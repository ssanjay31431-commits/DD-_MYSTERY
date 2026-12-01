const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  getOrderById,
  cancelOrder,
  getOrderTracking
} = require('../controllers/orderController');
const { confirmPaymentAndCreateOrder } = require('../controllers/paymentController');
const { deleteSingleOrder } = require('../controllers/adminController');
const { protect, admin } = require('../middleware/authMiddleware');
const { sensitiveWriteLimiter } = require('../middleware/securityMiddleware');

router.use(protect);

router.post('/confirm-payment', sensitiveWriteLimiter, confirmPaymentAndCreateOrder);

router.route('/')
  .post(sensitiveWriteLimiter, createOrder)
  .get(getMyOrders);

router.get('/admin/all', admin, getAllOrders);
router.put('/admin/:id/status', admin, updateOrderStatus);
router.delete('/admin/:id', admin, deleteSingleOrder);

router.get('/tracking/:id', getOrderTracking);
router.get('/:id', getOrderById);
router.put('/:id/cancel', cancelOrder);

module.exports = router;
