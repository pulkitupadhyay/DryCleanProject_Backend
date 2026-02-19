const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Notification = require('../models/Notification');
const whatsappService = require('../services/whatsappService');

// @desc    Webhook verification (GET)
// @route   GET /api/whatsapp/webhook
// @access  Public
const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'dryclean_webhook_token';

  if (mode && token) {
    if (mode === 'subscribe' && token === verifyToken) {
      console.log('WhatsApp webhook verified');
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  } else {
    res.sendStatus(400);
  }
};

// @desc    Webhook handler (POST)
// @route   POST /api/whatsapp/webhook
// @access  Public
const handleWebhook = async (req, res) => {
  try {
    // Verify signature if META_APP_SECRET is configured
    const signature = req.headers['x-hub-signature-256'];
    if (signature && !whatsappService.verifyWebhookSignature(signature, JSON.stringify(req.body))) {
      console.warn('Invalid webhook signature');
      return res.sendStatus(401);
    }

    const body = req.body;

    // Process webhook entries
    if (body.object === 'whatsapp_business_account') {
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          if (change.field === 'messages') {
            const value = change.value;

            // Process message status updates
            if (value.statuses) {
              for (const status of value.statuses) {
                const messageId = status.id;
                const statusValue = status.status; // sent, delivered, read, failed

                console.log(`WhatsApp status update: ${messageId} -> ${statusValue}`);

                // Update notification in database
                await Notification.updateFromWebhook(
                  messageId,
                  statusValue,
                  status.timestamp ? new Date(parseInt(status.timestamp) * 1000) : new Date()
                );
              }
            }

            // Process incoming messages (optional - for replies)
            if (value.messages) {
              for (const message of value.messages) {
                console.log('Incoming WhatsApp message:', {
                  from: message.from,
                  type: message.type,
                  text: message.text?.body
                });
                // Could implement reply handling here
              }
            }
          }
        }
      }
    }

    // Always respond with 200 to acknowledge receipt
    res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error);
    res.sendStatus(500);
  }
};

// @desc    Send notification for order
// @route   POST /api/whatsapp/send/:orderId
// @access  Private
const sendOrderNotification = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { type } = req.body; // order_collected, order_ready, pickup_reminder, etc.

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const customer = await Customer.findById(order.customer);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Check if customer has opted in for WhatsApp
    if (!customer.whatsappOptIn) {
      return res.status(400).json({
        success: false,
        message: 'Customer has not opted in for WhatsApp notifications'
      });
    }

    let result;
    switch (type) {
      case 'order_collected':
        result = await whatsappService.sendOrderCollectedNotification(order, customer);
        break;
      case 'order_ready':
        result = await whatsappService.sendOrderReadyNotification(order, customer);
        break;
      case 'order_delivered':
        result = await whatsappService.sendOrderDeliveredNotification(order, customer);
        break;
      case 'pickup_reminder':
        const readyEntry = order.statusHistory.find(h => h.status === 'ready');
        const daysSinceReady = readyEntry
          ? Math.floor((Date.now() - new Date(readyEntry.timestamp)) / (1000 * 60 * 60 * 24))
          : 0;
        result = await whatsappService.sendPickupReminder(order, customer, daysSinceReady);
        break;
      default:
        result = await whatsappService.sendStatusUpdateNotification(order, customer, type);
    }

    // Log notification
    await Notification.logNotification({
      orderId: order._id,
      customerId: customer._id,
      type,
      phone: customer.phone,
      templateName: type,
      status: result.success ? 'sent' : 'failed',
      messageId: result.messageId,
      error: result.error
    });

    if (result.success) {
      res.json({
        success: true,
        message: 'Notification sent successfully',
        messageId: result.messageId
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to send notification',
        error: result.error
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get notification history for order
// @route   GET /api/whatsapp/notifications/:orderId
// @access  Private
const getOrderNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ order: req.params.orderId })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: notifications });
  } catch (error) {
    next(error);
  }
};

// @desc    Get WhatsApp configuration status
// @route   GET /api/whatsapp/status
// @access  Private
const getWhatsAppStatus = async (req, res) => {
  const isConfigured = whatsappService.isEnabled();

  res.json({
    success: true,
    data: {
      configured: isConfigured,
      phoneNumberId: isConfigured ? process.env.WHATSAPP_PHONE_NUMBER_ID : null
    }
  });
};

module.exports = {
  verifyWebhook,
  handleWebhook,
  sendOrderNotification,
  getOrderNotifications,
  getWhatsAppStatus
};
