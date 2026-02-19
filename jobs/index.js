const cron = require('node-cron');
const { sendPickupReminders } = require('./pickupReminder');

/**
 * Initialize all scheduled jobs
 */
const initializeJobs = () => {
  console.log('[Jobs] Initializing scheduled jobs...');

  // Pickup reminder - runs daily at 10:00 AM
  cron.schedule('0 10 * * *', async () => {
    console.log('[Jobs] Running pickup reminder job');
    try {
      await sendPickupReminders();
    } catch (error) {
      console.error('[Jobs] Pickup reminder job failed:', error);
    }
  }, {
    timezone: 'Asia/Kolkata'
  });

  console.log('[Jobs] Scheduled: Pickup reminders at 10:00 AM IST daily');

  // You can add more scheduled jobs here
  // Example: Daily stats email at 9 PM
  // cron.schedule('0 21 * * *', async () => { ... });
};

/**
 * Run a specific job manually (useful for testing)
 */
const runJob = async (jobName) => {
  console.log(`[Jobs] Manually running job: ${jobName}`);

  switch (jobName) {
    case 'pickup-reminders':
      return await sendPickupReminders();
    default:
      throw new Error(`Unknown job: ${jobName}`);
  }
};

module.exports = {
  initializeJobs,
  runJob,
  sendPickupReminders
};
