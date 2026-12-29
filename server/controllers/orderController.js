const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const AdminSettings = require('../models/AdminSettings');
const NotificationLog = require('../models/NotificationLog');
const Payment = require('../models/Payment');
const { generateOrderId } = require('../utils/orderIdGenerator');
const { sendNotification } = require('../utils/emailService');

// @desc Create new order from cart / direct item with Manual UPI Payment System
// @route POST /api/orders
const { findUsableCoupon } = require('../utils/coupons');
const { isObjectId, isOrderReference, isPlainString, sameId } = require('../middleware/securityMiddleware');
const { resolveClothOptionPrice } = require('../utils/clothStock');

const canViewOrder = (user, order) =>
  Boolean(user) && (user.role === 'admin' || (Boolean(order.user) && sameId(order.user, user._id)));

const findOrderByReference = (param) => {
  if (isObjectId(param)) return Order.findById(param);
  if (isOrderReference(param)) return Order.findOne({ orderId: param });
  return null;
};

const createOrder = async (req, res) => {
  try {
    const { items, deliveryAddress, couponCode = '' } = req.body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
      return res.status(400).json({ message: 'No items in order' });
    }

    if (!deliveryAddress || typeof deliveryAddress !== 'object' || Array.isArray(deliveryAddress)) {
      return res.status(400).json({ message: 'Delivery address is required' });
    }

    // 1. Calculate Order Total on Backend, from database prices only
    const pricedItems = [];
    for (const item of items) {
      const rawId = item?.product?._id || item?.product;
      const dbProduct = isObjectId(rawId ? String(rawId) : '') ? await Product.findById(String(rawId)) : null;
      if (!dbProduct || ['INACTIVE', 'DRAFT'].includes(dbProduct.status)) {
        return res.status(400).json({ message: 'One of the items in your order is no longer available' });
      }
      const quantity = Math.min(20, Math.max(1, parseInt(item.quantity, 10) || 1));
      let variant = null;
      if (dbProduct.productType === 'VARIANT') {
        const variantId = String(item.variantId || item.variant?._id || '');
        variant = isObjectId(variantId) ? dbProduct.variants.id(variantId) : null;
        if (!variant || variant.active === false) {
          return res.status(400).json({ message: `Please choose an available option for ${dbProduct.name}` });
        }
      }
      const unitPrice = variant && variant.price > 0 ? Number(variant.price) : resolveClothOptionPrice(dbProduct, item.customization || item.customizationSnapshot || {});
      pricedItems.push({ item, dbProduct, quantity, unitPrice, variant });
    }

    const calculatedSubtotal = pricedItems.reduce((acc, { unitPrice, quantity }) => acc + unitPrice * quantity, 0);
    const deliveryFee = 0;
    let couponDiscount = 0;
    let appliedCouponCode = '';
    if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
      const couponResult = await findUsableCoupon(couponCode, calculatedSubtotal);
      if (couponResult.error) {
        return res.status(couponResult.status || 400).json({ message: couponResult.error });
      }
      couponDiscount = couponResult.discount;
      appliedCouponCode = couponResult.coupon.code;
    }

    const totalAmount = Math.max(0, calculatedSubtotal + deliveryFee - couponDiscount);

    // Idempotency / Double-click check: prevent duplicate order creation within 15 seconds for same user and total
    const recentDuplicate = await Order.findOne({
      user: req.user._id,
      totalAmount,
      createdAt: { $gte: new Date(Date.now() - 15000) }
    }).sort({ createdAt: -1 });

    if (recentDuplicate) {
      console.log(`[Order Idempotency] Returning existing order #${recentDuplicate.orderId} created ${Date.now() - new Date(recentDuplicate.createdAt).getTime()}ms ago.`);
      return res.status(200).json(recentDuplicate);
    }

    const customOrderId = await generateOrderId();

    // Calculate expected delivery date (4 days from now)
    const expectedDelivery = new Date();
    expectedDelivery.setDate(expectedDelivery.getDate() + 4);

    const orderItems = pricedItems.map(({ item, dbProduct, quantity, unitPrice, variant }) => {
      const cust = item.customization && typeof item.customization === 'object' ? item.customization : {};
      const selectedSize = isPlainString(String(cust.selectedSize || ''), 40) ? String(cust.selectedSize).trim() : '';
      const selectedColor = isPlainString(String(cust.selectedColor || ''), 40) ? String(cust.selectedColor).trim() : '';
      const selectedAttrs = [selectedSize && `Size ${selectedSize}`, selectedColor].filter(Boolean).join(' • ');
      const variantImage = variant
        ? `${req.protocol}://${req.get('host')}/api/products/${dbProduct._id}/image/variant/${variant._id}`
        : '';
      const colorIdx = !variant && (selectedColor || cust.favoriteColor) && Array.isArray(dbProduct.availableColors)
        ? dbProduct.availableColors.findIndex((c) => String(c.name || '').trim().toLowerCase() === String(selectedColor || cust.favoriteColor).trim().toLowerCase())
        : -1;
      const colorImage = colorIdx >= 0 && (dbProduct.availableColors[colorIdx]?.hasImage || dbProduct.availableColors[colorIdx]?.image)
        ? `${req.protocol}://${req.get('host')}/api/products/${dbProduct._id}/image/color/${colorIdx}`
        : '';
      const snapshotName = variant
        ? `${dbProduct.name} (${variant.name})`
        : selectedAttrs
          ? `${dbProduct.name} (${selectedAttrs})`
          : (dbProduct.name || 'DD Mystery Box');

      return {
        product: dbProduct._id,
        ...(variant ? { variant: { variantId: variant._id, name: variant.name, sku: variant.sku || '', image: variantImage } } : {}),
        productSnapshot: {
          name: snapshotName,
          image: variant ? variantImage : (colorImage || dbProduct.image || ''),
          price: unitPrice,
          description: dbProduct.description || '',
          contents: dbProduct.contents || []
        },
        customizationSnapshot: cust,
        quantity,
        unitPrice
      };
    });

    const order = new Order({
      orderNumber: customOrderId,
      orderId: customOrderId,
      user: req.user._id,
      items: orderItems,
      deliveryAddressSnapshot: deliveryAddress,
      pricing: {
        subtotal: calculatedSubtotal,
        deliveryFee,
        couponDiscount,
        totalAmount,
        advanceAmount: 0,
        amountPaid: 0,
        remainingBalance: totalAmount
      },
      subtotal: calculatedSubtotal,
      deliveryFee,
      couponDiscount,
      couponCode: appliedCouponCode,
      totalAmount,
      advanceAmount: 0,
      advancePaid: 0,
      amountPaid: 0,
      remainingBalance: totalAmount,
      remainingCodAmount: 0,
      paymentInfo: {
        method: 'Cashfree',
        provider: 'CASHFREE',
        status: 'PENDING_PAYMENT',
        paymentOrderId: customOrderId
      },
      orderStatus: 'PENDING_PAYMENT',
      trackingHistory: [
        {
          status: 'PENDING_PAYMENT',
          comment: 'Order registered. Awaiting online payment via Cashfree Payment Gateway.'
        }
      ],
      expectedDeliveryDate: expectedDelivery,
      luckyRewardUnlocked: totalAmount >= 199
    });

    const createdOrder = await order.save();

    // Create linked Payment document in DB
    try {
      await Payment.create({
        order: createdOrder._id,
        orderId: customOrderId,
        customer: req.user._id,
        amount: totalAmount,
        cashfreeOrderId: customOrderId,
        paymentReference: customOrderId,
        status: 'PENDING_PAYMENT'
      });
    } catch (payErr) {
      console.error('[Payment Record Init Warning]', payErr.message);
    }

    // Create an admin-visible notification log so admin dashboard shows a new order alert
    try {
      await NotificationLog.create({
        orderId: createdOrder.orderId,
        userId: createdOrder.user || null,
        customerName: createdOrder.deliveryAddressSnapshot?.fullName || createdOrder.user?.name || 'Customer',
        recipient: 'ADMIN',
        channel: 'Email',
        type: 'NEW_ORDER',
        event: 'NEW_ORDER',
        status: 'Sent',
        provider: 'System',
        subject: `New order ${createdOrder.orderId}`,
        content: `New order ${createdOrder.orderId} placed by ${createdOrder.deliveryAddressSnapshot?.fullName || 'Customer'}`,
        idempotencyKey: `ADMIN_${createdOrder.orderId}_NEW_ORDER`
      });
    } catch (logErr) {
      console.error(`[Order ${createdOrder.orderId}] Admin notification log error:`, logErr.message);
    }

    // Clear cart after placing order
    await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], couponApplied: { code: '', discountAmount: 0 } });

    // Send notification trigger with proper await and error handling
    try {
      console.log(`[Order ${createdOrder.orderId}] Sending notifications...`);
      await sendNotification({
        type: 'ORDER_PLACED',
        order: createdOrder,
        orderId: createdOrder.orderId,
        // createdOrder only contains the user ObjectId, so pass the authenticated
        // contact details explicitly instead of silently skipping customer email.
        recipientEmail: req.user.email,
        recipientPhone: req.user.phone
      });
      console.log(`[Order ${createdOrder.orderId}] Notifications sent successfully`);
    } catch (notificationError) {
      console.error(`[Order ${createdOrder.orderId}] Notification error (non-blocking):`, notificationError.message);
    }

    res.status(201).json(createdOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Get user's orders
// @route GET /api/orders
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Admin Get All Orders
// @route GET /api/orders/admin/all
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().populate('user', 'name email phone').sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Admin Update Order Status
// @route PUT /api/orders/admin/:id/status
const updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus, codStatus } = req.body;
    const order = await Order.findById(req.params.id).populate('user', 'name email phone');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (orderStatus) {
      order.orderStatus = orderStatus;
      order.trackingHistory.push({
        status: orderStatus,
        comment: `Order status updated to ${orderStatus} by DD Mystery Box Admin.`,
        timestamp: new Date()
      });
    }

    if (codStatus) {
      order.paymentInfo.codStatus = codStatus;
      if (codStatus === 'Collected') {
        order.paymentInfo.paymentStatus = 'Completed';
      }
    }

    const updatedOrder = await order.save();

    // Trigger status update email automatically only for specified stages (Order Confirmation, Packed, Delivery, Cancelled)
    try {
      const statusUpper = (orderStatus || '').toUpperCase();
      const shouldSendAutoEmail = 
        statusUpper.includes('PACKED') ||
        statusUpper.includes('DELIVERED') ||
        statusUpper.includes('OUT FOR DELIVERY') ||
        statusUpper.includes('CONFIRMED') ||
        statusUpper.includes('ORDER PLACED') ||
        statusUpper.includes('CANCELLED');

      if (shouldSendAutoEmail) {
        console.log(`[Order ${order.orderId}] Sending status update notification for "${orderStatus}"...`);
        await sendNotification({
          type: orderStatus || 'STATUS_UPDATE',
          order: updatedOrder,
          orderId: order.orderId
        });
        console.log(`[Order ${order.orderId}] Status notification sent successfully`);
      } else {
        console.log(`[Order ${order.orderId}] Skipping automatic status email for "${orderStatus}" per notification rules.`);
      }
    } catch (notificationError) {
      console.error(`[Order ${order.orderId}] Status notification error:`, notificationError.message);
    }

    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Get order details by mongo ID or custom orderId
// @route GET /api/orders/:id
const getOrderById = async (req, res) => {
  try {
    const query = findOrderByReference(req.params.id);
    const order = query ? await query.populate('user', 'name email phone') : null;

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Orders without an owner are visible to admins only.
    if (!canViewOrder(req.user, order)) {
      return res.status(403).json({ message: 'Not authorized to view this order' });
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Cancel order
// @route PUT /api/orders/:id/cancel
const cancelOrder = async (req, res) => {
  try {
    const order = isObjectId(req.params.id) ? await Order.findById(req.params.id) : null;
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (!canViewOrder(req.user, order)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].includes(order.orderStatus)) {
      return res.status(400).json({ message: `Cannot cancel order in state: ${order.orderStatus}` });
    }

    order.orderStatus = 'Cancelled';
    order.trackingHistory.push({
      status: 'Cancelled',
      comment: isPlainString(req.body.reason, 500) && req.body.reason.trim() ? req.body.reason.trim() : 'Order cancelled by customer.'
    });

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Track order status
// @route GET /api/orders/:id/tracking
const getOrderTracking = async (req, res) => {
  try {
    const query = findOrderByReference(req.params.id);
    const order = query ? await query : null;

    // Tracking reveals the delivery address, so only the order's owner (or an admin) may see it.
    if (!order || !canViewOrder(req.user, order)) {
      return res.status(404).json({ message: 'Order tracking details not found' });
    }

    res.json({
      orderId: order.orderId,
      currentStatus: order.orderStatus,
      trackingHistory: order.trackingHistory,
      expectedDeliveryDate: order.expectedDeliveryDate,
      deliveryAddressSnapshot: order.deliveryAddressSnapshot,
      advanceRequired: order.advanceRequired,
      advancePaid: order.advancePaid,
      remainingCodAmount: order.remainingCodAmount,
      items: order.items
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  getOrderById,
  cancelOrder,
  getOrderTracking
};
