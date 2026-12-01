const express = require('express');
const router = express.Router();
const {
  createCashfreeOrder,
  verifyCashfreePayment,
  handleCashfreeWebhook,
  adminGetPendingPayments,
  cleanupExpiredPendingPaymentsApi
} = require('../controllers/paymentController');
const crypto = require('crypto');
const { protect, admin } = require('../middleware/authMiddleware');
const { sensitiveWriteLimiter } = require('../middleware/securityMiddleware');

// Public Webhook route for Cashfree event notifications
router.post('/webhook', handleCashfreeWebhook);

// Protected Customer payment routes
router.post('/create-order', protect, sensitiveWriteLimiter, createCashfreeOrder);
router.post('/create-cashfree-order', protect, sensitiveWriteLimiter, createCashfreeOrder);
router.get('/order/:orderId', protect, verifyCashfreePayment);
router.get('/status/:orderId', protect, verifyCashfreePayment);
router.get('/verify/:orderId', protect, verifyCashfreePayment);

// Protected Admin payment routes
router.get('/admin/pending', protect, admin, adminGetPendingPayments);
router.get('/admin/list', protect, admin, adminGetPendingPayments);
router.delete('/admin/cleanup-expired', protect, admin, cleanupExpiredPendingPaymentsApi);
router.get('/cron-cleanup', (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  const received = Buffer.from(String(req.headers.authorization || ''));
  const expected = Buffer.from(`Bearer ${secret || ''}`);
  if (!secret || received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  next();
}, cleanupExpiredPendingPaymentsApi);

module.exports = router;
