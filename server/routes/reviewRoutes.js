const express = require('express');
const router = express.Router();
const { getReviews, createReview, updateReviewStatus } = require('../controllers/reviewController');
const { protect, admin } = require('../middleware/authMiddleware');
const { sensitiveWriteLimiter } = require('../middleware/securityMiddleware');

router.get('/', getReviews);
router.post('/', protect, sensitiveWriteLimiter, createReview);
router.put('/:id/status', protect, admin, updateReviewStatus);

module.exports = router;
