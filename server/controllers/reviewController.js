const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const { isObjectId, isPlainString } = require('../middleware/securityMiddleware');
const Product = require('../models/Product');

// @desc Get reviews for product or all approved reviews
// @route GET /api/reviews
const getReviews = async (req, res) => {
  try {
    const { productId } = req.query;
    const filter = { status: 'Approved' };
    if (productId) filter.product = productId;

    const reviews = await Review.find(filter).populate('user', 'name profileImage').populate('product', 'name').sort({ createdAt: -1 });
    res.json(reviews);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Create a review
// @route POST /api/reviews
const createReview = async (req, res) => {
  try {
    const { productId, orderId, rating, comment, image } = req.body;
    if (!productId || !rating || !comment) {
      return res.status(400).json({ message: 'Product ID, rating and comment are required' });
    }
    const numericRating = Number(rating);
    if (!isObjectId(String(productId)) || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Please choose a rating from 1 to 5' });
    }
    if (!isPlainString(comment, 2000) || !comment.trim()) {
      return res.status(400).json({ message: 'Please write a review of up to 2000 characters' });
    }
    if (image && !(isPlainString(image, 2048) && /^https:\/\//i.test(image))) {
      return res.status(400).json({ message: 'Review image must be an https URL' });
    }
    const productExists = await Product.exists({ _id: productId });
    if (!productExists) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // "Verified Purchase" only when this customer has a paid order containing the product.
    const paidOrder = await Order.findOne({
      user: req.user._id,
      // items.product is a Mixed field, so match both the ObjectId and string forms.
      'items.product': { $in: [new mongoose.Types.ObjectId(String(productId)), String(productId)] },
      'paymentInfo.status': 'PAID',
      ...(isObjectId(String(orderId || '')) ? { _id: orderId } : {})
    }).select('_id');

    const review = new Review({
      user: req.user._id,
      product: productId,
      order: paidOrder ? paidOrder._id : null,
      rating: numericRating,
      comment: comment.trim(),
      image: image || '',
      isVerifiedPurchase: Boolean(paidOrder),
      status: 'Approved'
    });

    const savedReview = await review.save();

    // Recalculate Product average rating
    const productReviews = await Review.find({ product: productId, status: 'Approved' });
    const avgRating = productReviews.reduce((acc, item) => item.rating + acc, 0) / productReviews.length;

    await Product.findByIdAndUpdate(productId, {
      rating: Number(avgRating.toFixed(1)),
      numReviews: productReviews.length
    });

    res.status(201).json(savedReview);
  } catch (error) {
    console.error('[Review] Create failed', { name: error?.name || 'Error' });
    res.status(400).json({ message: 'Could not save your review' });
  }
};

// @desc Admin moderate review
// @route PUT /api/reviews/:id/status
const updateReviewStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const review = await Review.findById(req.params.id);
    if (review) {
      review.status = status;
      await review.save();
      res.json(review);
    } else {
      res.status(404).json({ message: 'Review not found' });
    }
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = { getReviews, createReview, updateReviewStatus };
