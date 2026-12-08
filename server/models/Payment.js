const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    orderId: {
      type: String,
      required: true,
      index: true
    },
    cashfreeOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    customerDetails: {
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' }
    },
    deliveryAddressSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        productSnapshot: {
          name: { type: String, default: '' },
          image: { type: String, default: '' },
          price: { type: Number, default: 0 },
          description: { type: String, default: '' },
          contents: { type: Array, default: [] }
        },
        customizationSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
        quantity: { type: Number, default: 1 },
        unitPrice: { type: Number, default: 0 },
        variant: {
          variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
          name: { type: String, default: '' },
          sku: { type: String, default: '' },
          image: { type: String, default: '' }
        }
      }
    ],
    // Variant stock held for this checkout while the customer pays.
    // RESERVED -> COMMITTED (paid) or RELEASED (failed / cancelled / expired). NONE = nothing held.
    stockReservations: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        variantId: { type: mongoose.Schema.Types.ObjectId },
        quantity: { type: Number, min: 1 }
      }
    ],
    stockState: {
      type: String,
      enum: ['NONE', 'RESERVED', 'COMMITTED', 'RELEASED'],
      default: 'NONE'
    },
    reservationExpiresAt: { type: Date, default: null },
    pricing: {
      subtotal: { type: Number, default: 0 },
      deliveryFee: { type: Number, default: 0 },
      couponDiscount: { type: Number, default: 0 },
      totalAmount: { type: Number, default: 0 },
      advanceAmount: { type: Number, default: 0 },
      amountPaid: { type: Number, default: 0 },
      remainingBalance: { type: Number, default: 0 }
    },
    couponCode: {
      type: String,
      default: ''
    },
    amount: {
      type: Number,
      required: true
    },
    currency: {
      type: String,
      default: 'INR'
    },
    paymentSessionId: {
      type: String,
      default: ''
    },
    transactionId: {
      type: String,
      default: ''
    },
    paymentReference: {
      type: String,
      default: ''
    },
    paymentMethod: {
      type: String,
      default: 'CASHFREE'
    },
    status: {
      type: String,
      enum: [
        'PENDING_PAYMENT',
        'PENDING',
        'SUCCESS',
        'PAID',
        'FAILED',
        'CANCELLED',
        'EXPIRED'
      ],
      default: 'PENDING_PAYMENT'
    },
    paidAt: {
      type: Date
    },
    rawResponse: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  { timestamps: true }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
// Finds stale stock holds quickly.
paymentSchema.index({ stockState: 1, reservationExpiresAt: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
