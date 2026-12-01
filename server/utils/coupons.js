const Coupon = require('../models/Coupon');

const COUPON_CODE_RE = /^[A-Z0-9_-]{2,40}$/;

const normalizeCouponCode = (code) => (typeof code === 'string' ? code.trim().toUpperCase() : '');

const computeCouponDiscount = (coupon, subtotal) => {
  const amount = Math.max(0, Number(subtotal) || 0);
  let discount = 0;
  if (String(coupon.discountType).toLowerCase() === 'percentage') {
    discount = (amount * Number(coupon.discountValue || 0)) / 100;
    if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  } else {
    discount = Number(coupon.discountValue || 0);
  }
  return Math.round(Math.min(Math.max(0, discount), amount));
};

/**
 * Looks up a coupon that exists in the database and can be used right now
 * for this subtotal. Only coupons created in Admin → Coupons are honoured.
 * Returns { coupon, discount } or { error, status }.
 */
const findUsableCoupon = async (rawCode, subtotal) => {
  const code = normalizeCouponCode(rawCode);
  if (!code || !COUPON_CODE_RE.test(code)) {
    return { error: 'Invalid or expired coupon code', status: 404 };
  }

  const coupon = await Coupon.findOne({ code, isActive: true });
  if (!coupon) return { error: 'Invalid or expired coupon code', status: 404 };
  if (coupon.expiryDate && new Date() > new Date(coupon.expiryDate)) {
    return { error: 'This coupon has expired', status: 400 };
  }
  if (coupon.usageLimit > 0 && coupon.timesUsed >= coupon.usageLimit) {
    return { error: 'Coupon usage limit reached', status: 400 };
  }
  if ((Number(subtotal) || 0) < (coupon.minOrderAmount || 0)) {
    return {
      error: `Minimum order amount of ₹${coupon.minOrderAmount} required for coupon ${coupon.code}`,
      status: 400
    };
  }

  return { coupon, discount: computeCouponDiscount(coupon, subtotal) };
};

/** Counts one use, only while the coupon is still under its limit. */
const recordCouponUse = async (code) => {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return;
  await Coupon.updateOne(
    {
      code: normalized,
      $or: [{ usageLimit: { $lte: 0 } }, { $expr: { $lt: ['$timesUsed', '$usageLimit'] } }]
    },
    { $inc: { timesUsed: 1 } }
  );
};

module.exports = { findUsableCoupon, computeCouponDiscount, recordCouponUse, normalizeCouponCode };
