const Order = require('../models/Order');
const User = require('../models/User');
const Cart = require('../models/Cart');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const NotificationLog = require('../models/NotificationLog');
const { generateOrderId } = require('../utils/orderIdGenerator');
const { findUsableCoupon, recordCouponUse } = require('../utils/coupons');
const {
  reserveVariantStock,
  undoReservations,
  releaseReservation,
  commitReservation,
  releaseExpiredReservations,
  reservationExpiry
} = require('../utils/variantStock');
const { checkClothOptionStock, deductClothStockForOrder, resolveClothOptionPrice } = require('../utils/clothStock');
const { isObjectId, isOrderReference, isPlainString, sameId } = require('../middleware/securityMiddleware');

const MAX_CHECKOUT_ITEMS = 20;
const MAX_ITEM_QUANTITY = 20;

const amountsMatch = (a, b) => Math.abs(Number(a) - Number(b)) < 0.01;

const canAccessPayment = (user, { payment, order }) => {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const owner = payment?.customer || order?.user;
  return Boolean(owner) && sameId(owner, user._id);
};

// Only the delivery fields the checkout form sends; anything else is dropped.
const ADDRESS_FIELDS = ['fullName', 'mobileNumber', 'email', 'houseNo', 'street', 'area', 'landmark',
  'city', 'district', 'state', 'pincode', 'addressType'];
const pickDeliveryAddress = (raw) => {
  const address = {};
  for (const field of ADDRESS_FIELDS) {
    if (raw[field] !== undefined && raw[field] !== null && isPlainString(String(raw[field]), 300)) {
      address[field] = String(raw[field]).trim();
    }
  }
  for (const field of ['latitude', 'longitude']) {
    const value = Number(raw[field]);
    if (raw[field] !== undefined && raw[field] !== null && raw[field] !== '' && Number.isFinite(value)) address[field] = value;
  }
  return address;
};
const { sendNotification } = require('../utils/emailService');
const {
  createOrderSession,
  verifyOrderPayment,
  verifyWebhookSignature,
  isConfigured
} = require('../services/cashfreeService');

const logPaymentError = (operation, error) => {
  const code = error?.code;
  console.error(`[${operation}]`, {
    name: error?.name || 'Error',
    status: error?.status || error?.response?.status,
    code: typeof code === 'number' || /^[A-Z0-9_-]+$/i.test(String(code || '')) ? code : undefined
  });
};

/**
 * Helper: Finalize Paid Order in MongoDB
 * ONLY called after server-side verification confirms payment status is PAID.
 * Creates ONE final Order document safely and idempotently.
 */
const finalizePaidOrder = async (orderIdOrCashfreeId, transactionId = '', rawData = null, verifiedAmount) => {
  let payment = await Payment.findOne({
    $or: [{ cashfreeOrderId: orderIdOrCashfreeId }, { orderId: orderIdOrCashfreeId }]
  });

  if (!payment) {
    throw new Error(`Temporary payment checkout record not found for ID: ${orderIdOrCashfreeId}`);
  }

  // IDEMPOTENCY CHECK: If already finalized & Order created, return existing order
  if (payment.status === 'PAID' && payment.order) {
    const existingOrder = await Order.findById(payment.order).populate('user', 'name email phone');
    if (existingOrder) return existingOrder;
  }

  // The amount Cashfree collected must equal the amount this checkout was created for.
  if (verifiedAmount === undefined || !amountsMatch(verifiedAmount, payment.amount)) {
    const mismatch = new Error('Verified payment amount does not match the checkout amount');
    mismatch.code = 'AMOUNT_MISMATCH';
    throw mismatch;
  }

  // Variant stock held for this checkout becomes the sale.
  const stockResult = await commitReservation(payment);

  const customOrderId = payment.orderId;
  const expectedDelivery = new Date();
  expectedDelivery.setDate(expectedDelivery.getDate() + 4);

  const fullPricing = {
    subtotal: payment.pricing?.subtotal || payment.amount || 0,
    deliveryFee: payment.pricing?.deliveryFee || 0,
    couponDiscount: payment.pricing?.couponDiscount || 0,
    totalAmount: payment.pricing?.totalAmount || payment.amount || 0,
    advanceAmount: 0,
    amountPaid: payment.pricing?.totalAmount || payment.amount || 0,
    remainingBalance: 0
  };

  // CREATE FINAL ORDER DOCUMENT IN MONGODB
  const order = new Order({
    orderNumber: customOrderId,
    orderId: customOrderId,
    user: payment.customer,
    items: payment.items,
    deliveryAddressSnapshot: payment.deliveryAddressSnapshot,
    pricing: fullPricing,
    subtotal: fullPricing.subtotal,
    deliveryFee: fullPricing.deliveryFee,
    couponDiscount: fullPricing.couponDiscount,
    couponCode: payment.couponCode,
    totalAmount: fullPricing.totalAmount,
    amountPaid: fullPricing.amountPaid,
    remainingBalance: 0,
    paymentInfo: {
      method: 'Cashfree',
      provider: 'CASHFREE',
      status: 'PAID',
      paymentOrderId: customOrderId,
      cashfreeOrderId: payment.cashfreeOrderId,
      paymentSessionId: payment.paymentSessionId,
      transactionId: transactionId || payment.transactionId || `cf_tx_${Date.now()}`
    },
    orderStatus: 'ORDER_CONFIRMED',
    trackingHistory: [
      {
        status: 'ORDER_CONFIRMED',
        comment: `Online payment verified successfully via Cashfree. Ref: ${transactionId || customOrderId}`,
        timestamp: new Date()
      },
      ...(stockResult.ok ? [] : [{
        status: 'ORDER_CONFIRMED',
        comment: 'Stock alert: payment arrived after the stock hold expired and a variant sold out meanwhile. Please check stock before dispatch.',
        timestamp: new Date()
      }])
    ],
    expectedDeliveryDate: expectedDelivery,
    luckyRewardUnlocked: payment.pricing.totalAmount >= 199
  });

  let createdOrder;
  try {
    createdOrder = await order.save();
  } catch (saveError) {
    // A concurrent verification (webhook + browser) already created this order.
    if (saveError?.code === 11000) {
      const existing = await Order.findOne({ orderId: customOrderId }).populate('user', 'name email phone');
      if (existing) return existing;
    }
    throw saveError;
  }

  if (payment.couponCode) {
    await recordCouponUse(payment.couponCode).catch((error) => logPaymentError('Coupon Usage Update Warning', error));
  }

  await deductClothStockForOrder(Product, payment.items).catch((error) => logPaymentError('Cloth Stock Deduct Warning', error));

  // Update Payment record link
  payment.order = createdOrder._id;
  payment.status = 'PAID';
  payment.transactionId = transactionId || payment.transactionId || `cf_tx_${Date.now()}`;
  payment.paidAt = new Date();
  if (rawData) payment.rawResponse = rawData;
  await payment.save();

  // Clear customer cart in MongoDB
  if (payment.customer) {
    await Cart.findOneAndUpdate(
      { user: payment.customer },
      { items: [], couponApplied: { code: '', discountAmount: 0 } }
    ).catch(() => {});
  }

  // Send Email / SMS Notifications
  sendNotification({
    type: 'ORDER_CONFIRMATION',
    order: createdOrder,
    orderId: createdOrder.orderNumber || createdOrder.orderId,
    recipientEmail: payment.customerDetails?.email || payment.deliveryAddressSnapshot?.email,
    recipientPhone: payment.customerDetails?.phone || payment.deliveryAddressSnapshot?.mobileNumber
  }).catch((error) => logPaymentError('Notification Dispatch Warning', error));

  // Admin Notification Log
  NotificationLog.create({
    orderId: createdOrder.orderId,
    userId: createdOrder.user || null,
    customerName: payment.customerDetails?.name || 'Customer',
    recipient: 'ADMIN',
    channel: 'Email',
    type: 'NEW_ORDER',
    event: 'NEW_ORDER',
    status: 'Sent',
    provider: 'System',
    subject: `Order Paid & Confirmed #${createdOrder.orderId}`,
    content: `Payment of ₹${createdOrder.totalAmount} verified via Cashfree. Order #${createdOrder.orderId} confirmed.`
  }).catch(() => {});

  return createdOrder;
};

/**
 * Returns stock held by checkouts whose payment window has passed.
 * Throttled to once a minute unless forced; never throws.
 */
let lastStockSettle = 0;
async function settleStaleReservations({ force = false, limit } = {}) {
  if (!force && Date.now() - lastStockSettle < 60 * 1000) return 0;
  lastStockSettle = Date.now();
  try {
    return await releaseExpiredReservations({ verifyOrderPayment, finalizePaidOrder, limit });
  } catch (error) {
    logPaymentError('Stale Stock Settle Warning', error);
    return 0;
  }
}

/**
 * @desc Step 1: Create Cashfree Checkout Session & Temporary Payment Record
 * @route POST /api/payments/create-order
 * @access Protected (User)
 */
const createCashfreeOrder = async (req, res, next) => {
  try {
    const { items, couponCode = '' } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'No items in checkout' });
    }
    if (items.length > MAX_CHECKOUT_ITEMS) {
      return res.status(400).json({ message: `A checkout can contain at most ${MAX_CHECKOUT_ITEMS} items` });
    }

    if (!req.body.deliveryAddress || typeof req.body.deliveryAddress !== 'object' || Array.isArray(req.body.deliveryAddress)) {
      return res.status(400).json({ message: 'Delivery address is required' });
    }
    const deliveryAddress = pickDeliveryAddress(req.body.deliveryAddress);
    if (!deliveryAddress.fullName || !deliveryAddress.mobileNumber) {
      return res.status(400).json({ message: 'Delivery address needs a name and mobile number' });
    }

    // SERVER-SIDE PRICE VALIDATION: Recalculate prices directly from DB Product models
    let calculatedSubtotal = 0;
    const orderItems = [];
    const reservationLines = [];

    for (const item of items) {
      if (!item || typeof item !== 'object') {
        return res.status(400).json({ message: 'Invalid checkout item' });
      }
      const rawId = item.product?._id || item.product || item._id;
      const productId = rawId ? String(rawId) : '';

      // Prices always come from the product in the database, never from the browser.
      const dbProduct = isObjectId(productId) ? await Product.findById(productId) : null;
      if (!dbProduct || ['INACTIVE', 'DRAFT'].includes(dbProduct.status)) {
        return res.status(400).json({ message: 'One of the items in your cart is no longer available. Please refresh your cart.' });
      }
      if (dbProduct.status === 'OUT_OF_STOCK') {
        return res.status(400).json({ message: `${dbProduct.name} is out of stock` });
      }

      const quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(1, parseInt(item.quantity, 10) || 1));

      // Variant products need a real, active option; its price and stock come from the database.
      let variant = null;
      if (dbProduct.productType === 'VARIANT') {
        const variantId = String(item.variantId || item.variant?._id || '');
        variant = isObjectId(variantId) ? dbProduct.variants.id(variantId) : null;
        if (!variant || variant.active === false) {
          return res.status(400).json({ message: `Please choose an available option for ${dbProduct.name}` });
        }
        if (variant.stock < quantity) {
          return res.status(400).json({
            message: variant.stock > 0
              ? `Only ${variant.stock} left of ${dbProduct.name} (${variant.name})`
              : `${dbProduct.name} (${variant.name}) is out of stock`
          });
        }
        reservationLines.push({ product: dbProduct._id, variantId: variant._id, quantity });
      }

      const rawCustomization = item.customization || item.customizationSnapshot || {};
      const customization = rawCustomization && typeof rawCustomization === 'object' && !Array.isArray(rawCustomization) ? rawCustomization : {};
      const unitPrice = variant && variant.price > 0 ? Number(variant.price) : resolveClothOptionPrice(dbProduct, customization);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return res.status(400).json({ message: `${dbProduct.name} cannot be purchased right now` });
      }
      calculatedSubtotal += unitPrice * quantity;

      const variantImage = variant
        ? `${req.protocol}://${req.get('host')}/api/products/${dbProduct._id}/image/variant/${variant._id}`
        : '';
      if (!variant) {
        const clothStock = checkClothOptionStock(dbProduct, customization);
        if (clothStock.tracked) {
          if (clothStock.error) {
            return res.status(400).json({ message: clothStock.error });
          }
          if (clothStock.available < quantity) {
            const desc = [clothStock.colorName, clothStock.size].filter(Boolean).join(' - ');
            return res.status(400).json({
              message: clothStock.available > 0
                ? `Only ${clothStock.available} left of ${dbProduct.name} (${desc})`
                : `${dbProduct.name} (${desc}) is out of stock`
            });
          }
        }
      }
      const selectedSize = isPlainString(String(customization.selectedSize || ''), 40) ? String(customization.selectedSize).trim() : '';
      const selectedColor = isPlainString(String(customization.selectedColor || ''), 40) ? String(customization.selectedColor).trim() : '';
      const selectedAttrs = [selectedSize && `Size ${selectedSize}`, selectedColor].filter(Boolean).join(' • ');
      const snapshotName = variant
        ? `${dbProduct.name} (${variant.name})`
        : selectedAttrs
          ? `${dbProduct.name} (${selectedAttrs})`
          : (dbProduct.name || 'DD Mystery Box');

      const colorImgIndex = !variant && (selectedColor || customization.favoriteColor) && Array.isArray(dbProduct.availableColors)
        ? dbProduct.availableColors.findIndex((c) => String(c.name || '').trim().toLowerCase() === String(selectedColor || customization.favoriteColor).trim().toLowerCase())
        : -1;
      const colorImageUrl = colorImgIndex >= 0 && (dbProduct.availableColors[colorImgIndex]?.hasImage || dbProduct.availableColors[colorImgIndex]?.image)
        ? `${req.protocol}://${req.get('host')}/api/products/${dbProduct._id}/image/color/${colorImgIndex}`
        : '';

      orderItems.push({
        product: dbProduct._id,
        productSnapshot: {
          // The variant or selected size/colour is part of the name/image so every order view shows the exact choice.
          name: snapshotName,
          image: variant ? variantImage : (colorImageUrl || dbProduct.image || ''),
          price: unitPrice,
          description: dbProduct.description || '',
          contents: dbProduct.contents || []
        },
        customizationSnapshot: customization,
        quantity,
        unitPrice,
        ...(variant ? { variant: { variantId: variant._id, name: variant.name, sku: variant.sku || '', image: variantImage } } : {})
      });
    }

    // Server-side coupon verification: only active coupons from Admin → Coupons, within their limits.
    let couponDiscount = 0;
    let validatedCouponCode = '';
    if (couponCode && String(couponCode).trim()) {
      const result = await findUsableCoupon(String(couponCode), calculatedSubtotal);
      if (result.error) {
        return res.status(result.status || 400).json({ message: result.error });
      }
      couponDiscount = result.discount;
      validatedCouponCode = result.coupon.code;
    }

    const deliveryFee = 0;
    const totalAmount = Math.max(1, Math.round(calculatedSubtotal + deliveryFee - couponDiscount));

    if (isNaN(totalAmount) || totalAmount <= 0) {
      return res.status(400).json({ message: 'Invalid total payment amount calculated' });
    }

    // Hold variant stock for this checkout (all-or-nothing, atomic per variant).
    let reservations = [];
    let expiresAt = null;
    if (reservationLines.length > 0) {
      await settleStaleReservations({ force: true });
      const reserved = await reserveVariantStock(reservationLines);
      if (!reserved.ok) {
        const product = await Product.findById(reserved.failed.product).select('name variants');
        const variant = product?.variants.id(reserved.failed.variantId);
        const left = Math.max(0, variant?.stock || 0);
        return res.status(409).json({
          message: left > 0
            ? `Only ${left} left of ${product.name} (${variant.name}). Please lower the quantity.`
            : `${product?.name || 'This product'} (${variant?.name || 'option'}) just sold out.`,
          code: 'OUT_OF_STOCK'
        });
      }
      reservations = reserved.reservations;
      expiresAt = reservationExpiry();
    }

    try {
      const customOrderId = await generateOrderId();

      const customerDetails = {
        name: deliveryAddress.fullName || req.user.name || 'Customer',
        email: deliveryAddress.email || req.user.email || 'customer@example.com',
        phone: deliveryAddress.mobileNumber || req.user.phone || '9999999999'
      };

      const returnUrl = `${process.env.CLIENT_URL || 'https://dd-mystery.vercel.app'}/payment?order_id=${customOrderId}`;

      // Create Cashfree Payment Order Session
      const cashfreeSession = await createOrderSession({
        orderId: customOrderId,
        amount: totalAmount,
        currency: 'INR',
        customer: {
          id: String(req.user._id),
          ...customerDetails
        },
        returnUrl,
        expiresAt: expiresAt || undefined
      });

      if (!cashfreeSession || !cashfreeSession.paymentSessionId) {
        throw new Error('Failed to obtain Cashfree payment session');
      }

      const finalOrderId = cashfreeSession.paymentOrderId || customOrderId;

      // CREATE TEMPORARY CHECKOUT / PAYMENT RECORD (DO NOT CREATE ORDER DOC YET)
      const payment = await Payment.create({
        orderId: finalOrderId,
        cashfreeOrderId: finalOrderId,
        customer: req.user._id,
        customerDetails,
        deliveryAddressSnapshot: deliveryAddress,
        items: orderItems,
        pricing: {
          subtotal: calculatedSubtotal,
          deliveryFee,
          couponDiscount,
          totalAmount
        },
        couponCode: validatedCouponCode,
        amount: totalAmount,
        currency: 'INR',
        paymentSessionId: cashfreeSession.paymentSessionId,
        paymentReference: finalOrderId,
        paymentMethod: 'CASHFREE',
        status: 'PENDING_PAYMENT',
        stockReservations: reservations,
        stockState: reservations.length > 0 ? 'RESERVED' : 'NONE',
        reservationExpiresAt: expiresAt
      });

      res.status(201).json({
        success: true,
        order_id: finalOrderId,
        orderId: finalOrderId,
        paymentSessionId: cashfreeSession.paymentSessionId,
        payment_session_id: cashfreeSession.paymentSessionId,
        mode: cashfreeSession.mode || 'production',
        environment: cashfreeSession.environment || 'PRODUCTION',
        amount: totalAmount,
        currency: 'INR',
        paymentId: payment._id
      });
    } catch (checkoutError) {
      // Cashfree or saving failed: give the held stock back straight away.
      if (reservations.length > 0) {
        await undoReservations(reservations).catch((error) => logPaymentError('Stock Undo Warning', error));
      }
      throw checkoutError;
    }
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Step 2: Verify Cashfree Payment Status Server-Side & Create Order if PAID
 * @route GET /api/payments/status/:orderId
 * @route GET /api/payments/order/:orderId
 * @access Protected (User)
 */
const verifyCashfreePayment = async (req, res) => {
  try {
    const param = req.params.orderId;
    if (!isOrderReference(param)) {
      return res.status(400).json({ message: 'Order ID parameter is required' });
    }

    // Check if Order already exists in DB
    let order = await Order.findOne({ $or: [{ orderId: param }, { orderNumber: param }] }).populate('user', 'name email phone');
    let payment = await Payment.findOne({ $or: [{ cashfreeOrderId: param }, { orderId: param }] });

    // Customers may only look up their own checkouts. Same response as "not found" to avoid probing.
    if (!canAccessPayment(req.user, { payment, order })) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order && order.paymentInfo?.status === 'PAID') {
      return res.json({
        success: true,
        paymentStatus: 'PAID',
        orderStatus: 'ORDER_CONFIRMED',
        order,
        payment
      });
    }

    // Call Cashfree REST API to verify payment status
    try {
      const cashfreeResult = await verifyOrderPayment(param);

      if (cashfreeResult.isPaid) {
        // PAYMENT VERIFIED: Create final Order document safely
        order = await finalizePaidOrder(param, cashfreeResult.transactionId, cashfreeResult, cashfreeResult.orderAmount);
        payment = await Payment.findOne({ $or: [{ cashfreeOrderId: param }, { orderId: param }] });

        return res.json({
          success: true,
          paymentStatus: 'PAID',
          orderStatus: 'ORDER_CONFIRMED',
          message: 'Payment verified and order confirmed successfully!',
          order,
          payment
        });
      } else if (['FAILED', 'CANCELLED', 'EXPIRED', 'TERMINATED'].includes(cashfreeResult.status)) {
        if (payment) {
          // Cashfree has closed this order: no payment can arrive, so held stock goes back.
          await releaseReservation(payment._id).catch((error) => logPaymentError('Stock Release Warning', error));
          payment.status = cashfreeResult.status === 'TERMINATED' ? 'CANCELLED' : cashfreeResult.status;
          await Payment.updateOne({ _id: payment._id }, { $set: { status: payment.status } });
        }

        return res.json({
          success: false,
          paymentStatus: cashfreeResult.status,
          orderStatus: 'NONE',
          message: `Payment was ${cashfreeResult.status.toLowerCase()}. Order was not placed.`,
          payment
        });
      }
    } catch (cfErr) {
      logPaymentError('Cashfree Verification Warning', cfErr);
    }

    res.json({
      success: true,
      paymentStatus: payment?.status || 'PENDING_PAYMENT',
      orderStatus: order?.orderStatus || 'PENDING_PAYMENT',
      order,
      payment
    });
  } catch (error) {
    logPaymentError('Verify Cashfree Payment Error', error);
    res.status(500).json({ message: 'Failed to verify payment' });
  }
};

/**
 * @desc Cashfree Webhook Listener (Idempotent & Authenticated)
 * @route POST /api/payments/webhook
 * @access Public (Cashfree Server)
 */
const handleCashfreeWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-webhook-signature'];
    const timestamp = req.headers['x-webhook-timestamp'];
    const payload = req.body || {};

    // Every webhook must carry a valid Cashfree signature over the exact raw body, in every environment.
    if (!signature || !timestamp || !req.rawBody || !verifyWebhookSignature(signature, req.rawBody, timestamp)) {
      console.error('[Cashfree Webhook] Rejected: missing or invalid signature');
      return res.status(401).json({ message: 'Invalid webhook signature' });
    }

    const eventType = payload.type || payload.event;
    const orderData = payload.data?.order || payload.order || {};
    const orderId = orderData.order_id || payload.data?.order_id;
    const paymentData = payload.data?.payment || payload.payment || {};
    const paymentStatus = paymentData.payment_status || orderData.order_status;

    if (!orderId || !isOrderReference(String(orderId))) {
      return res.status(200).json({ status: 'OK', message: 'No order_id in webhook' });
    }

    if (paymentStatus === 'SUCCESS' || paymentStatus === 'PAID' || eventType === 'PAYMENT_SUCCESS_WEBHOOK') {
      // Never trust the event alone: confirm the order is PAID, and for how much, with Cashfree's API.
      const confirmed = await verifyOrderPayment(String(orderId));
      if (!confirmed.isPaid) {
        console.warn('[Cashfree Webhook] Success event not confirmed by Cashfree API', { status: confirmed.status });
        return res.status(200).json({ status: 'OK', message: 'Payment not confirmed' });
      }
      const transactionId = paymentData.cf_payment_id || confirmed.transactionId || `cf_wh_${Date.now()}`;
      await finalizePaidOrder(String(orderId), String(transactionId), payload, confirmed.orderAmount);
    } else if (paymentStatus === 'FAILED' || paymentStatus === 'CANCELLED' || paymentStatus === 'EXPIRED') {
      await Payment.findOneAndUpdate(
        { $or: [{ cashfreeOrderId: orderId }, { orderId }] },
        { status: paymentStatus }
      ).catch(() => {});
    }

    res.status(200).json({ status: 'OK' });
  } catch (error) {
    logPaymentError('Cashfree Webhook Error', error);
    res.status(500).json({ status: 'ERROR' });
  }
};

/**
 * Helper: Automatically delete unpaid pending checkout records older than 24 hours (1 day)
 */
const cleanupExpiredPendingPayments = async () => {
  try {
    await settleStaleReservations({ force: true, limit: 100 });
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const result = await Payment.deleteMany({
      status: { $in: ['PENDING', 'PENDING_PAYMENT', 'FAILED', 'CANCELLED', 'EXPIRED'] },
      stockState: { $ne: 'RESERVED' },
      createdAt: { $lt: oneDayAgo }
    });
    if (result.deletedCount > 0) {
      console.log(`[Auto Cleanup] Deleted ${result.deletedCount} unpaid pending checkout records older than 24 hours.`);
    }
    return result.deletedCount || 0;
  } catch (err) {
    logPaymentError('Auto Cleanup Pending Payments Error', err);
    return 0;
  }
};

/**
 * @desc Admin Get Payments List (Audit Log for all checkout attempts)
 * @route GET /api/payments/admin/pending
 * @route GET /api/payments/admin/list
 * @access Admin
 */
const adminGetPendingPayments = async (req, res) => {
  try {
    // Automatically purge unpaid checkout attempts older than 24 hours
    await cleanupExpiredPendingPayments();

    const payments = await Payment.find()
      .populate('customer', 'name email phone')
      .populate({
        path: 'order',
        // Only the fields the admin list shows; full orders carry base64 image snapshots.
        select: 'orderId orderNumber totalAmount orderStatus paymentInfo.status paymentInfo.transactionId createdAt user',
        populate: { path: 'user', select: 'name email phone' }
      })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(payments);
  } catch (error) {
    logPaymentError('Admin Get Payments Error', error);
    res.status(500).json({ message: 'Failed to fetch payments list' });
  }
};

/**
 * @desc Admin Manual Purge Expired Pending Payments (>24h)
 * @route DELETE /api/payments/admin/cleanup-expired
 * @access Admin
 */
const cleanupExpiredPendingPaymentsApi = async (req, res) => {
  try {
    const count = await cleanupExpiredPendingPayments();
    res.json({
      success: true,
      deletedCount: count,
      message: `Cleaned up ${count} unpaid pending checkout records older than 24 hours.`
    });
  } catch (error) {
    logPaymentError('Cleanup Expired API Error', error);
    res.status(500).json({ message: 'Failed to clean expired payments' });
  }
};

module.exports = {
  confirmPaymentAndCreateOrder: createCashfreeOrder,
  createCashfreeOrder,
  getPaymentDetailsForOrder: verifyCashfreePayment,
  verifyCashfreePayment,
  handleCashfreeWebhook,
  adminGetPendingPayments,
  adminGetPaymentsList: adminGetPendingPayments,
  createPaymentSession: createCashfreeOrder,
  finalizePaidOrder,
  cleanupExpiredPendingPayments,
  cleanupExpiredPendingPaymentsApi,
  settleStaleReservations
};
