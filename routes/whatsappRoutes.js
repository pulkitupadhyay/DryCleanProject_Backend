const express = require('express');
const router = express.Router();
const {
  verifyWebhook,
  handleWebhook,
  sendOrderNotification,
  getOrderNotifications,
  getWhatsAppStatus
} = require('../controllers/whatsappController');
const { auth } = require('../middleware/auth');

// Webhook endpoints (public - called by Meta)
router.get('/webhook', verifyWebhook);
router.post('/webhook', handleWebhook);

// Protected endpoints
router.get('/status', auth, getWhatsAppStatus);
router.post('/send/:orderId', auth, sendOrderNotification);
router.get('/notifications/:orderId', auth, getOrderNotifications);

module.exports = router;
