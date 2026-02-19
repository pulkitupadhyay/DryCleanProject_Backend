const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true,
    index: true
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: [
      'order_collected',
      'order_processing',
      'order_washed',
      'order_ready',
      'order_delivered',
      'order_cancelled',
      'pickup_reminder'
    ],
    required: true
  },
  channel: {
    type: String,
    enum: ['whatsapp', 'sms', 'email'],
    default: 'whatsapp'
  },
  recipient: {
    phone: String,
    email: String
  },
  message: {
    templateName: String,
    body: String
  },
  status: {
    type: String,
    enum: ['pending', 'sent', 'delivered', 'read', 'failed'],
    default: 'pending'
  },
  externalId: {
    type: String, // WhatsApp message ID
    index: true
  },
  error: String,
  metadata: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  sentAt: Date,
  deliveredAt: Date,
  readAt: Date
}, {
  timestamps: true
});

// Index for querying recent notifications
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ order: 1, type: 1 });

// Static method to log a notification
notificationSchema.statics.logNotification = async function(data) {
  return this.create({
    order: data.orderId,
    customer: data.customerId,
    type: data.type,
    channel: data.channel || 'whatsapp',
    recipient: {
      phone: data.phone
    },
    message: {
      templateName: data.templateName,
      body: data.messageBody
    },
    status: data.status || 'pending',
    externalId: data.messageId,
    error: data.error,
    sentAt: data.status === 'sent' ? new Date() : undefined
  });
};

// Update notification status from webhook
notificationSchema.statics.updateFromWebhook = async function(messageId, status, timestamp) {
  const updateData = { status };

  if (status === 'delivered') {
    updateData.deliveredAt = timestamp || new Date();
  } else if (status === 'read') {
    updateData.readAt = timestamp || new Date();
  }

  return this.findOneAndUpdate(
    { externalId: messageId },
    updateData,
    { new: true }
  );
};

module.exports = mongoose.model('Notification', notificationSchema);
