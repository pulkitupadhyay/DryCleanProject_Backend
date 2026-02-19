const axios = require('axios');

const WHATSAPP_API_URL = 'https://graph.facebook.com/v18.0';

class WhatsAppService {
  constructor() {
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    this.isConfigured = !!(this.phoneNumberId && this.accessToken);
  }

  /**
   * Check if WhatsApp is configured
   */
  isEnabled() {
    return this.isConfigured;
  }

  /**
   * Format phone number for WhatsApp (remove + and spaces)
   */
  formatPhoneNumber(phone) {
    // Remove all non-digits except leading +
    let formatted = phone.replace(/[^\d+]/g, '');
    // Remove + if present
    if (formatted.startsWith('+')) {
      formatted = formatted.substring(1);
    }
    return formatted;
  }

  /**
   * Send a template message
   */
  async sendTemplateMessage(to, templateName, components = []) {
    if (!this.isEnabled()) {
      console.log('WhatsApp not configured, skipping message');
      return { success: false, error: 'WhatsApp not configured' };
    }

    try {
      const response = await axios.post(
        `${WHATSAPP_API_URL}/${this.phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: this.formatPhoneNumber(to),
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            components
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return {
        success: true,
        messageId: response.data.messages?.[0]?.id,
        data: response.data
      };
    } catch (error) {
      console.error('WhatsApp API Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  /**
   * Send a text message (for testing/custom messages)
   */
  async sendTextMessage(to, text) {
    if (!this.isEnabled()) {
      console.log('WhatsApp not configured, skipping message');
      return { success: false, error: 'WhatsApp not configured' };
    }

    try {
      const response = await axios.post(
        `${WHATSAPP_API_URL}/${this.phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: this.formatPhoneNumber(to),
          type: 'text',
          text: { body: text }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return {
        success: true,
        messageId: response.data.messages?.[0]?.id,
        data: response.data
      };
    } catch (error) {
      console.error('WhatsApp API Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  /**
   * Send order collected notification
   */
  async sendOrderCollectedNotification(order, customer) {
    const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const expectedDate = new Date(order.expectedDeliveryDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short'
    });

    // Using template message with parameters
    const components = [
      {
        type: 'body',
        parameters: [
          { type: 'text', text: customer.name },
          { type: 'text', text: order.orderNumber },
          { type: 'text', text: itemCount.toString() },
          { type: 'text', text: expectedDate },
          { type: 'text', text: order.totalAmount.toString() }
        ]
      }
    ];

    const result = await this.sendTemplateMessage(
      customer.phone,
      'order_collected',
      components
    );

    // If template not approved, fall back to text message
    if (!result.success && result.error?.includes('template')) {
      const message = `Hi ${customer.name}! Your order #${order.orderNumber} has been received with ${itemCount} item(s).\n\nExpected ready: ${expectedDate}\nTotal: ₹${order.totalAmount}\n\nWe'll notify you when ready!`;
      return this.sendTextMessage(customer.phone, message);
    }

    return result;
  }

  /**
   * Send order ready notification
   */
  async sendOrderReadyNotification(order, customer) {
    const components = [
      {
        type: 'body',
        parameters: [
          { type: 'text', text: customer.name },
          { type: 'text', text: order.orderNumber },
          { type: 'text', text: order.amountDue.toString() }
        ]
      }
    ];

    const result = await this.sendTemplateMessage(
      customer.phone,
      'order_ready',
      components
    );

    // Fallback to text message
    if (!result.success && result.error?.includes('template')) {
      const message = `Hi ${customer.name}! Great news! Your order #${order.orderNumber} is ready for pickup.\n\nAmount due: ₹${order.amountDue}\nStore hours: 9 AM - 8 PM\n\nThank you!`;
      return this.sendTextMessage(customer.phone, message);
    }

    return result;
  }

  /**
   * Send pickup reminder
   */
  async sendPickupReminder(order, customer, daysSinceReady) {
    const components = [
      {
        type: 'body',
        parameters: [
          { type: 'text', text: customer.name },
          { type: 'text', text: order.orderNumber },
          { type: 'text', text: daysSinceReady.toString() }
        ]
      }
    ];

    const result = await this.sendTemplateMessage(
      customer.phone,
      'pickup_reminder',
      components
    );

    // Fallback to text message
    if (!result.success && result.error?.includes('template')) {
      const message = `Hi ${customer.name}! Reminder: Your order #${order.orderNumber} has been ready for ${daysSinceReady} days.\n\nPlease pick up at your convenience.\nStore hours: 9 AM - 8 PM`;
      return this.sendTextMessage(customer.phone, message);
    }

    return result;
  }

  /**
   * Send order delivered confirmation
   */
  async sendOrderDeliveredNotification(order, customer) {
    const message = `Hi ${customer.name}! Your order #${order.orderNumber} has been delivered.\n\nThank you for choosing us! We hope to serve you again soon.`;
    return this.sendTextMessage(customer.phone, message);
  }

  /**
   * Send order status update (generic)
   */
  async sendStatusUpdateNotification(order, customer, status) {
    const statusMessages = {
      processing: `Hi ${customer.name}! Your order #${order.orderNumber} is now being processed. We'll notify you when it's ready!`,
      washed: `Hi ${customer.name}! Your order #${order.orderNumber} has been washed and is being prepared. Almost ready!`,
      cancelled: `Hi ${customer.name}, Your order #${order.orderNumber} has been cancelled. If you have any questions, please contact us.`
    };

    const message = statusMessages[status];
    if (message) {
      return this.sendTextMessage(customer.phone, message);
    }

    return { success: false, error: 'Unknown status' };
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(signature, body) {
    const crypto = require('crypto');
    const appSecret = process.env.META_APP_SECRET;

    if (!appSecret) {
      console.warn('META_APP_SECRET not configured');
      return true; // Skip verification if not configured
    }

    const expectedSignature = crypto
      .createHmac('sha256', appSecret)
      .update(body)
      .digest('hex');

    return signature === `sha256=${expectedSignature}`;
  }
}

// Export singleton instance
module.exports = new WhatsAppService();
