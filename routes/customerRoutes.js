const express = require('express');
const router = express.Router();
const {
  getAllCustomers,
  searchCustomers,
  getByPhone,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerOrders,
  getCustomerPayments,
  addAdvancePayment,
  getBalance
} = require('../controllers/customerController');
const { auth, roleAuth } = require('../middleware/auth');

router.use(auth);

router.get('/', getAllCustomers);
router.get('/search', searchCustomers);
router.get('/phone/:phone', getByPhone);
router.get('/:id', getCustomerById);
router.post('/', createCustomer);
router.put('/:id', updateCustomer);
router.delete('/:id', roleAuth('admin'), deleteCustomer);
router.get('/:id/orders', getCustomerOrders);
router.get('/:id/payments', getCustomerPayments);
router.post('/:id/advance', addAdvancePayment);
router.get('/:id/balance', getBalance);

module.exports = router;
