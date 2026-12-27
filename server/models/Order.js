const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.Mixed, ref: 'Product' },
  productSnapshot: {
    name: String,
    image: String,
    price: Number,
    description: String,
    contents: [mongoose.Schema.Types.Mixed]
  },
  customizationSnapshot: {
    recipientName: String,
    birthdayDate: String,
    age: Number,
    gender: String,
    favoriteColor: String,
    theme: String,
    selectedSize: String,
    selectedColor: String,
    personalMessage: String,
    giftPreferences: String,
    thingsToAvoid: String,
    photoUrl: String
  },
  quantity: { type: Number, required: true, default: 1 },
  unitPrice: { type: Number, required: true },
  // Present only for variant products; productSnapshot.name/image already include the variant.
  variant: {
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, default: '' },
    sku: { type: String, default: '' },
    image: { type: String, default: '' }
  }
});

const trackingEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  comment: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true }, // DDMB-2026-XXXXX
    orderId: { type: String, required: true, unique: true }, // Same as orderNumber for compatibility
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: [orderItemSchema],
    deliveryAddressSnapshot: {
      fullName: String,
      mobileNumber: String,
      houseNo: String,
      street: String,
      area: String,
      city: String,
      district: String,
      state: String,
      pincode: String,
      landmark: String,
      addressType: String,
      latitude: Number,
      longitude: Number
    },
    pricing: {
      subtotal: { type: Number, required: true },
      deliveryFee: { type: Number, default: 0 },
      couponDiscount: { type: Number, default: 0 },
      totalAmount: { type: Number, required: true },
      advanceAmount: { type: Number, required: true },
      amountPaid: { type: Number, required: true },
      remainingBalance: { type: Number, required: true }
    },
    // Top-level pricing fields for easy querying / backwards compatibility:
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    couponDiscount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    totalAmount: { type: Number, required: true },
    advanceAmount: { type: Number, required: true, default: 0 },
    advancePaid: { type: Number, default: 0 }, // Same as amountPaid
    amountPaid: { type: Number, required: true, default: 0 },
    remainingBalance: { type: Number, required: true, default: 0 },
    remainingCodAmount: { type: Number, default: 0 }, // For backward compatibility with old records

    paymentInfo: {
      method: {
        type: String,
        enum: [
          'Cashfree',
          'Cashfree Payment Gateway',
          'CASHFREE',
          'Manual UPI',
          'MANUAL_UPI',
          'ADVANCE',
          'FULL',
          'Full Online Payment',
          'Cash on Delivery',
          'Advance (₹100) + Cash on Delivery'
        ],
        required: true,
        default: 'Cashfree'
      },
      provider: { type: String, default: 'CASHFREE' },
      status: {
        type: String,
        enum: [
          'SUCCESS',
          'PAID',
          'PARTIALLY_PAID',
          'PENDING',
          'PENDING_PAYMENT',
          'SCREENSHOT_SUBMITTED',
          'PAYMENT_VERIFICATION',
          'PAYMENT_COMPLETED',
          'FAILED',
          'REJECTED',
          'Completed'
        ],
        default: 'PENDING'
      },
      paymentOrderId: { type: String, unique: true, sparse: true },
      paymentSessionId: { type: String, default: '' },
      transactionId: { type: String, default: '' }
    },
    orderStatus: {
      type: String,
      enum: [
        'PENDING_PAYMENT',
        'PAYMENT_FAILED',
        'SCREENSHOT_SUBMITTED',
        'PAYMENT_VERIFICATION',
        'PAYMENT_COMPLETED',
        'ORDER_CONFIRMED',
        'ORDER PLACED',
        'PAYMENT VERIFIED',
        'CONFIRMED',
        'Order Confirmed', // Compatibility
        'Preparing',
        'PREPARING',
        'Packed',
        'PACKED',
        'Shipped',
        'SHIPPED',
        'Out for Delivery',
        'OUT FOR DELIVERY',
        'Delivered',
        'DELIVERED',
        'Cancelled',
        'CANCELLED'
      ],
      default: 'PENDING_PAYMENT'
    },
    shipment: {
      status: { type: String, default: 'NOT_CREATED' },
      provider: { type: String, default: null },
      shipmentId: { type: String, default: null },
      awb: { type: String, default: null },
      trackingUrl: { type: String, default: null }
    },
    trackingHistory: [trackingEventSchema],
    expectedDeliveryDate: { type: Date },
    luckyRewardUnlocked: { type: Boolean, default: false }
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
