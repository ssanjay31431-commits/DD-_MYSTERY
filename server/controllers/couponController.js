const Coupon = require('../models/Coupon');
const { findUsableCoupon } = require('../utils/coupons');

// @desc Validate coupon code
// @route POST /api/coupons/validate
const validateCoupon = async (req, res) => {
  try {
    const { code } = req.body;
    const orderAmount = Math.max(0, Number(req.body.orderAmount) || 0);
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ message: 'Coupon code is required' });
    }

    // Same rules the checkout applies when it charges the customer.
    const result = await findUsableCoupon(code, orderAmount);
    if (result.error) {
      return res.status(result.status || 400).json({ message: result.error });
    }
    const { coupon, discount } = result;

    res.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      calculatedDiscount: discount,
      message: `Coupon '${coupon.code}' applied successfully!`
    });
  } catch (error) {
    console.error('[Coupon] Validate failed', { name: error?.name || 'Error' });
    res.status(500).json({ message: 'Could not check this coupon right now' });
  }
};

// @desc Admin get all coupons
// @route GET /api/coupons
const getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json(coupons);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Admin create coupon
// @route POST /api/coupons
const createCoupon = async (req, res) => {
  try {
    const { code, discountType, discountValue, minOrderAmount, maxDiscount, expiryDate, usageLimit } = req.body;
    const existing = await Coupon.findOne({ code: code.toUpperCase() });
    if (existing) {
      return res.status(400).json({ message: 'Coupon with this code already exists' });
    }

    const coupon = new Coupon({
      code: code.toUpperCase(),
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      expiryDate,
      usageLimit
    });

    const savedCoupon = await coupon.save();
    res.status(201).json(savedCoupon);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Admin update coupon
// @route PUT /api/coupons/:id
const updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (coupon) {
      Object.assign(coupon, req.body);
      const updatedCoupon = await coupon.save();
      res.json(updatedCoupon);
    } else {
      res.status(404).json({ message: 'Coupon not found' });
    }
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Admin delete coupon
// @route DELETE /api/coupons/:id
const deleteCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (coupon) {
      res.json({ message: 'Coupon deleted successfully' });
    } else {
      res.status(404).json({ message: 'Coupon not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { validateCoupon, getCoupons, createCoupon, updateCoupon, deleteCoupon };
