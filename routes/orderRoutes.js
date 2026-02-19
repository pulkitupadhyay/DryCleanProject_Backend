const express = require('express');
const router = express.Router();
const {
  getAllOrders,
  getOrderStats,
  getPendingPickups,
  getOrdersByStatus,
  getOrderById,
  getByOrderNumber,
  createOrder,
  updateOrderStatus,
  updateOrder,
  cancelOrder,
  recordPayment
} = require('../controllers/orderController');
const { auth, roleAuth } = require('../middleware/auth');

router.use(auth);

router.get('/', getAllOrders);
router.get('/stats', getOrderStats);
router.get('/pending-pickup', getPendingPickups);
router.get('/by-status/:status', getOrdersByStatus);
router.get('/number/:orderNumber', getByOrderNumber);
router.get('/:id', getOrderById);
router.post('/', createOrder);
router.put('/:id', updateOrder);
router.patch('/:id/status', updateOrderStatus);
router.post('/:id/payment', recordPayment);
router.delete('/:id', roleAuth('admin', 'manager'), cancelOrder);

module.exports = router;
