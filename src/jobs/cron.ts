/**
 * Simple cron-like scheduler using setInterval
 * TODO: Replace with node-cron package for production: npm install node-cron @types/node-cron
 */
function scheduleInterval(pattern: string, callback: () => void | Promise<void>) {
  // Parse cron pattern (simplified - only handles */10, 0, 30 4 patterns)
  if (pattern === '*/10 * * * *') {
    // Every 10 minutes
    setInterval(callback, 10 * 60 * 1000);
  } else if (pattern === '0 * * * *') {
    // Every hour at minute 0
    const now = new Date();
    const msUntilNextHour = (60 - now.getMinutes()) * 60 * 1000 - now.getSeconds() * 1000;
    setTimeout(() => {
      callback();
      setInterval(callback, 60 * 60 * 1000);
    }, msUntilNextHour);
  } else if (pattern === '30 4 * * *') {
    // Daily at 4:30 AM
    const now = new Date();
    const targetTime = new Date();
    targetTime.setHours(4, 30, 0, 0);
    if (targetTime <= now) {
      targetTime.setDate(targetTime.getDate() + 1);
    }
    const msUntilTarget = targetTime.getTime() - now.getTime();
    setTimeout(() => {
      callback();
      setInterval(callback, 24 * 60 * 60 * 1000);
    }, msUntilTarget);
  } else {
    logger.warn({ pattern }, 'Unsupported cron pattern, skipping');
  }
}
import { buildLogger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { QUEUE_NAMES } from '../config/constants';

const logger = buildLogger();

/**
 * Initialize cron jobs
 * Mirrors Rails: lib/tasks/generic_timed.rake
 */
export function initializeCronJobs(queues: any) {
  // Daily jobs (runs at 4:30 AM UTC / 12:30 AM MST)
  scheduleInterval('30 4 * * *', async () => {
    logger.info('Running daily cron jobs');

    try {
      // Sync Shopify webhooks
      await queues[QUEUE_NAMES.SHOPIFY_SYNC_WEBHOOKS].add('sync-webhooks', {});

      // Generate invoices for all businesses
      const businessProfiles = await prisma.businessProfile.findMany({
        where: { installedApp: true },
      });

      for (const businessProfile of businessProfiles) {
        // Calculate tomorrow in client's timezone, then schedule for 10am
        // TODO: Implement timezone-aware scheduling
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const year = tomorrow.getFullYear();
        const month = tomorrow.getMonth() + 1;
        const day = tomorrow.getDate();

        // Schedule invoice generation for 10am tomorrow in client timezone
        // For now, schedule with a delay
        const delay = 10 * 60 * 60 * 1000; // 10 hours
        await queues[QUEUE_NAMES.BUSINESS_GENERATE_INVOICE].add(
          'generate-invoice',
          { businessProfileId: businessProfile.id, year, month, day },
          { delay }
        );
      }

      // Send discount expiration notifications
      for (const businessProfile of businessProfiles) {
        if (businessProfile.daysBeforeExpirationReminders) {
          await queues[QUEUE_NAMES.CRON_SEND_DISCOUNT_EXPIRATION_NOTIFICATIONS].add(
            'send-discount-expiration-notifications',
            {
              businessProfileId: businessProfile.id,
              daysBeforeExpiration: businessProfile.daysBeforeExpirationReminders,
            }
          );
        }
      }

      // Send discount available notifications
      for (const businessProfile of businessProfiles) {
        await queues[QUEUE_NAMES.CRON_SEND_DISCOUNT_AVAILABLE_NOTIFICATIONS].add(
          'send-discount-available-notifications',
          { businessProfileId: businessProfile.id }
        );
      }

      // Check for missing Shopify orders
      for (const businessProfile of businessProfiles) {
        await queues[QUEUE_NAMES.SHOPIFY_SYNC_ORDERS].add('check-missing-orders', {
          businessProfileId: businessProfile.id,
        });
      }

      logger.info('Daily cron jobs completed');
    } catch (error) {
      logger.error({ error }, 'Error running daily cron jobs');
    }
  });

  // Hourly jobs
  scheduleInterval('0 * * * *', async () => {
    logger.info('Running hourly cron jobs');

    try {
      // Setup client daily stats for next day (if last hour of day)
      const businessProfiles = await prisma.businessProfile.findMany({
        where: { installedApp: true },
      });

      for (const businessProfile of businessProfiles) {
        // TODO: Check if last hour of day in client timezone
        // For now, run for all businesses
        await queues[QUEUE_NAMES.STATS_CLIENT_DAILY_STAT_SETUP].add(
          'client-daily-stat-setup',
          { businessProfileId: businessProfile.id }
        );
      }

      // Beginning of day jobs (9am in client timezone)
      // TODO: Implement timezone-aware scheduling
      for (const businessProfile of businessProfiles) {
        await queues[QUEUE_NAMES.EMAIL_SEND_DAILY_EARNINGS].add('send-daily-earnings', {
          businessProfileId: businessProfile.id,
        });
      }

      logger.info('Hourly cron jobs completed');
    } catch (error) {
      logger.error({ error }, 'Error running hourly cron jobs');
    }
  });

  // 10-minute jobs
  scheduleInterval('*/10 * * * *', async () => {
    logger.info('Running 10-minute cron jobs');

    try {
      // Expire discounts
      await queues[QUEUE_NAMES.DISCOUNT_EXPIRE].add('expire-discounts', {});

      // Update client stats
      const businessProfiles = await prisma.businessProfile.findMany({
        where: { installedApp: true },
      });

      for (const businessProfile of businessProfiles) {
        // Update hourly stats
        await queues[QUEUE_NAMES.STATS_CALCULATE_CLIENT_HOURLY_STATS].add(
          'calculate-client-hourly-stats',
          { businessProfileId: businessProfile.id }
        );

        // Update daily stats
        await queues[QUEUE_NAMES.STATS_CALCULATE_CLIENT_DAILY_STATS].add(
          'calculate-client-daily-stats',
          { businessProfileId: businessProfile.id }
        );

        // Update weekly stats
        await queues[QUEUE_NAMES.STATS_CALCULATE_CLIENT_WEEKLY_STATS].add(
          'calculate-client-weekly-stats',
          { businessProfileId: businessProfile.id }
        );

        // Update monthly stats
        await queues[QUEUE_NAMES.STATS_CALCULATE_CLIENT_MONTHLY_STATS].add(
          'calculate-client-monthly-stats',
          { businessProfileId: businessProfile.id }
        );

        // Update annual stats
        await queues[QUEUE_NAMES.STATS_CALCULATE_CLIENT_ANNUAL_STATS].add(
          'calculate-client-annual-stats',
          { businessProfileId: businessProfile.id }
        );

        // Update total stats
        await queues[QUEUE_NAMES.STATS_CALCULATE_CLIENT_TOTAL_STATS].add(
          'calculate-client-total-stats',
          { businessProfileId: businessProfile.id }
        );
      }

      // Update loot stats
      await queues[QUEUE_NAMES.STATS_CALCULATE_LOOT_HOURLY_STATS].add('calculate-loot-hourly-stats', {
        isEndOfHour: false,
      });
      await queues[QUEUE_NAMES.STATS_CALCULATE_LOOT_DAILY_STATS].add('calculate-loot-daily-stats', {});
      await queues[QUEUE_NAMES.STATS_CALCULATE_LOOT_WEEKLY_STATS].add('calculate-loot-weekly-stats', {});
      await queues[QUEUE_NAMES.STATS_CALCULATE_LOOT_MONTHLY_STATS].add('calculate-loot-monthly-stats', {});
      await queues[QUEUE_NAMES.STATS_CALCULATE_LOOT_ANNUAL_STATS].add('calculate-loot-annual-stats', {});
      await queues[QUEUE_NAMES.STATS_CALCULATE_LOOT_TOTAL_STATS].add('calculate-loot-total-stats', {});

      logger.info('10-minute cron jobs completed');
    } catch (error) {
      logger.error({ error }, 'Error running 10-minute cron jobs');
    }
  });

  logger.info('Cron jobs initialized');
}

