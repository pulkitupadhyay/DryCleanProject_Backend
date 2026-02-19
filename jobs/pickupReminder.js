const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Notification = require('../models/Notification');
const whatsappService = require('../services/whatsappService');

/**
 * Send pickup reminders for orders that have been ready for 2+ days
 * This job should be scheduled to run daily (e.g., at 10 AM)
 */
const sendPickupReminders = async () => {
  console.log('[PickupReminder] Starting pickup reminder job...');

  if (!whatsappService.isEnabled()) {
    console.log('[PickupReminder] WhatsApp not configured, skipping');
    return { sent: 0, skipped: 0, failed: 0 };
  }

  try {
    // Find orders that are ready
    const readyOrders = await Order.find({ status: 'ready' })
      .populate('customer')
      .lean();

    console.log(`[PickupReminder] Found ${readyOrders.length} ready orders`);

    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const order of readyOrders) {
      // Calculate days since ready
      const readyEntry = order.statusHistory?.find(h => h.status === 'ready');
      const readyDate = readyEntry?.timestamp || order.updatedAt;
      const daysSinceReady = Math.floor((Date.now() - new Date(readyDate)) / (1000 * 60 * 60 * 24));

      // Only send reminder if ready for 2+ days
      if (daysSinceReady < 2) {
        continue;
      }

      const customer = order.customer;

      // Skip if customer hasn't opted in
      if (!customer?.whatsappOptIn) {
        skipped++;
        continue;
      }

      // Check if we already sent a reminder today
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const existingReminder = await Notification.findOne({
        order: order._id,
        type: 'pickup_reminder',
        createdAt: { $gte: today }
      });

      if (existingReminder) {
        console.log(`[PickupReminder] Already sent reminder for ${order.orderNumber} today`);
        skipped++;
        continue;
      }

      // Send reminder
      try {
        const result = await whatsappService.sendPickupReminder(order, customer, daysSinceReady);

        // Log notification
        await Notification.logNotification({
          orderId: order._id,
          customerId: customer._id,
          type: 'pickup_reminder',
          phone: customer.phone,
          templateName: 'pickup_reminder',
          status: result.success ? 'sent' : 'failed',
          messageId: result.messageId,
          error: result.error
        });

        if (result.success) {
          console.log(`[PickupReminder] Sent reminder for ${order.orderNumber} (${daysSinceReady} days)`);
          sent++;
        } else {
          console.log(`[PickupReminder] Failed to send reminder for ${order.orderNumber}: ${result.error}`);
          failed++;
        }
      } catch (error) {
        console.error(`[PickupReminder] Error sending reminder for ${order.orderNumber}:`, error.message);
        failed++;
      }

      // Small delay between messages to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log(`[PickupReminder] Completed: ${sent} sent, ${skipped} skipped, ${failed} failed`);
    return { sent, skipped, failed };
  } catch (error) {
    console.error('[PickupReminder] Job error:', error);
    throw error;
  }
};

module.exports = { sendPickupReminders };
