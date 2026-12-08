/*
 * Variant stock: the single place where variant stock quantities change.
 *
 * Flow (per checkout):
 *   reserve   – when the customer starts paying, each variant's stock is
 *               decreased atomically, but only if enough is left. Two people
 *               can never both get the last unit.
 *   commit    – payment confirmed: the reservation becomes the sale.
 *   release   – payment failed, was cancelled, or the checkout expired:
 *               the reserved units go back on the shelf, exactly once.
 *
 * Individual (SINGLE) products are not touched here; their stock behaves as before.
 */
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Payment = require('../models/Payment');

// How long a checkout may hold variant stock. Cashfree is told to expire the
// payment order at the same moment, so no payment can arrive after release.
const RESERVATION_MINUTES = 30;
// Extra wait after expiry before stale holds are released (clock skew, slow webhooks).
const RELEASE_GRACE_MS = 10 * 60 * 1000;

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

/** Sums quantities per product+variant so one checkout makes one decrement per variant. */
const groupReservations = (lines) => {
  const map = new Map();
  for (const line of lines) {
    const key = `${line.product}:${line.variantId}`;
    const existing = map.get(key);
    if (existing) existing.quantity += line.quantity;
    else map.set(key, { product: String(line.product), variantId: String(line.variantId), quantity: line.quantity });
  }
  return [...map.values()];
};

const decrementVariant = (productId, variantId, quantity) => Product.updateOne(
  {
    _id: toObjectId(productId),
    variants: { $elemMatch: { _id: toObjectId(variantId), active: { $ne: false }, stock: { $gte: quantity } } }
  },
  { $inc: { 'variants.$.stock': -quantity } }
);

const incrementVariant = (productId, variantId, quantity) => Product.updateOne(
  { _id: toObjectId(productId), 'variants._id': toObjectId(variantId) },
  { $inc: { 'variants.$.stock': quantity } }
);

/**
 * Atomically takes stock for every line, or nothing at all.
 * Returns { ok: true, reservations } or { ok: false, failed } (the line that ran out).
 */
const reserveVariantStock = async (lines) => {
  const reservations = groupReservations(lines);
  const taken = [];
  for (const line of reservations) {
    const result = await decrementVariant(line.product, line.variantId, line.quantity);
    if (result.modifiedCount !== 1) {
      // Undo what this checkout already took, then report the shortage.
      await Promise.all(taken.map((done) => incrementVariant(done.product, done.variantId, done.quantity)));
      return { ok: false, failed: line };
    }
    taken.push(line);
  }
  return { ok: true, reservations };
};

/** Puts reserved units back. Safe to call repeatedly: only the first call per payment does anything. */
const releaseReservation = async (paymentId) => {
  const payment = await Payment.findOneAndUpdate(
    { _id: paymentId, stockState: 'RESERVED' },
    { $set: { stockState: 'RELEASED' } },
    { new: false }
  );
  if (!payment) return false;
  await Promise.all((payment.stockReservations || []).map((line) =>
    incrementVariant(line.product, line.variantId, line.quantity)
  ));
  return true;
};

/**
 * Marks a paid checkout's reserved stock as sold.
 * If the hold had already been released (payment confirmed after expiry),
 * tries to take the stock again. Returns { ok, reason }.
 */
const commitReservation = async (payment) => {
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, stockState: 'RESERVED' },
    { $set: { stockState: 'COMMITTED' } }
  );
  if (claimed) return { ok: true };

  const current = await Payment.findById(payment._id).select('stockState stockReservations');
  if (!current || current.stockState !== 'RELEASED') return { ok: true }; // NONE or already COMMITTED

  const lines = (current.stockReservations || []).map((line) => ({
    product: line.product, variantId: line.variantId, quantity: line.quantity
  }));
  const again = await reserveVariantStock(lines);
  await Payment.updateOne({ _id: payment._id }, { $set: { stockState: 'COMMITTED' } });
  return again.ok ? { ok: true } : { ok: false, reason: 'STOCK_UNAVAILABLE_AFTER_PAYMENT' };
};

/**
 * Releases holds whose payment window has passed. Each stale checkout is first
 * checked with Cashfree: a payment that did go through is finalized instead.
 * Never throws; failures are retried on the next call.
 */
const releaseExpiredReservations = async ({ verifyOrderPayment, finalizePaidOrder, limit = 25 } = {}) => {
  const cutoff = new Date(Date.now() - RELEASE_GRACE_MS);
  const stale = await Payment.find({ stockState: 'RESERVED', reservationExpiresAt: { $lt: cutoff } })
    .select('_id cashfreeOrderId amount')
    .limit(limit)
    .lean();

  let released = 0;
  for (const payment of stale) {
    try {
      if (verifyOrderPayment) {
        const result = await verifyOrderPayment(payment.cashfreeOrderId);
        if (result.isPaid) {
          if (finalizePaidOrder) {
            await finalizePaidOrder(payment.cashfreeOrderId, result.transactionId, result, result.orderAmount);
          }
          continue;
        }
      }
      if (await releaseReservation(payment._id)) released += 1;
    } catch (error) {
      console.warn('[Variant Stock] Could not settle a stale reservation yet', { name: error?.name || 'Error' });
    }
  }
  return released;
};

/** Gives back stock taken by reserveVariantStock when the checkout could not be created. */
const undoReservations = async (reservations) => {
  await Promise.all((reservations || []).map((line) => incrementVariant(line.product, line.variantId, line.quantity)));
};

const reservationExpiry = () => new Date(Date.now() + RESERVATION_MINUTES * 60 * 1000);

module.exports = {
  RESERVATION_MINUTES,
  reserveVariantStock,
  undoReservations,
  releaseReservation,
  commitReservation,
  releaseExpiredReservations,
  reservationExpiry
};
