

// const express = require('express');
// const router = express.Router();
// const { protect, authorize } = require('../middleware/auth');
// const {
//   getRevenueReport,
//   getServiceReport,
//   getCustomerReport,
//   getOrderReport
// } = require('../controllers/reportController');

// // All report routes require authentication and manager/admin role
// router.use(protect);
// router.use(authorize('manager', 'admin'));

// router.get('/revenue', getRevenueReport);
// router.get('/services', getServiceReport);
// router.get('/customers', getCustomerReport);
// router.get('/orders', getOrderReport);

// module.exports = router;
const express = require('express');
const router = express.Router();

// Auth middleware
const { auth, roleAuth } = require('../middleware/auth');

// Report controllers
const {
  getRevenueReport,
  getServiceReport,
  getCustomerReport,
  getOrderReport
} = require('../controllers/reportController');

// 🔐 Protect all report routes
router.use(auth);
router.use(roleAuth('manager', 'admin'));

// 📊 Report endpoints
router.get('/revenue', getRevenueReport);
router.get('/services', getServiceReport);
router.get('/customers', getCustomerReport);
router.get('/orders', getOrderReport);

module.exports = router;
