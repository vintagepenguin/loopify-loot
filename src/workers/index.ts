import 'dotenv/config';
import { Worker, Processor } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../../utils/env';
import { buildLogger } from '../../utils/logger';
import { QueueName, queueCatalog, resolveQueueKey } from '../../config/queues';
import { getHistoricalOrdersWorker } from './shopify/getHistoricalOrders.worker';
import { productUpdateWorker } from './shopify/productUpdate.worker';
import { orderPaidWorker } from './shopify/orderPaid.worker';
import { orderFulfilledWorker } from './shopify/orderFulfilled.worker';
import { orderUpdateWorker } from './shopify/orderUpdate.worker';
import { orderProductProcessorWorker } from './shopify/orderProductProcessor.worker';
import { refundOrderWorker } from './shopify/refundOrder.worker';
import { addTagToOrderWorker } from './shopify/addTagToOrder.worker';
import { fulfillOrderWorker } from './shopify/fulfillOrder.worker';
import { deleteProductWorker } from './shopify/deleteProduct.worker';
import { publishShopifyProductWorker } from './shopify/publishShopifyProduct.worker';
import { collectionUpdateWorker } from './shopify/collectionUpdate.worker';
import { deleteCollectionWorker } from './shopify/deleteCollection.worker';
import { userUpdateWorker } from './shopify/userUpdate.worker';
import { deleteCustomerWorker } from './shopify/deleteCustomer.worker';
import { customerRedactWorker } from './shopify/customerRedact.worker';
import { customerDataRequestWorker } from './shopify/customerDataRequest.worker';
import { appUninstalledWorker } from './shopify/appUninstalled.worker';
import { shopRedactWorker } from './shopify/shopRedact.worker';
import { discountCreatedWorker } from './shopify/discountCreated.worker';
import { deleteDiscountWorker } from './shopify/deleteDiscount.worker';
import { updateDiscountWorker } from './shopify/updateDiscount.worker';
import { syncToKlaviyoWorker } from './marketing/syncToKlaviyo.worker';
import { syncUserToMarketingPlatformWorker } from './marketing/syncUserToMarketingPlatform.worker';
import { syncToSendlaneWorker } from './marketing/syncToSendlane.worker';
import { syncToAttentiveWorker } from './marketing/syncToAttentive.worker';
import { syncToPostscriptWorker } from './marketing/syncToPostscript.worker';
import { syncToOmnisendWorker } from './marketing/syncToOmnisend.worker';
import { lowSyncUserToMarketingPlatformWorker } from './marketing/lowSyncUserToMarketingPlatform.worker';
import { expireDiscountsWorker } from './discount/expireDiscounts.worker';
import { updateDiscountInShopifyWorker } from './discount/updateDiscountInShopify.worker';
import { discountExpirationNotificationWorker } from './discount/discountExpirationNotification.worker';
import { discountAvailableNotificationWorker } from './discount/discountAvailableNotification.worker';
import { sendDiscountExpirationNotificationsWorker } from './cron/sendDiscountExpirationNotifications.worker';
import { sendDiscountAvailableNotificationsWorker } from './cron/sendDiscountAvailableNotifications.worker';
import { upsellProductPurchasedWorker } from './order/upsellProductPurchased.worker';
import { orderReturnWorker } from './order/orderReturn.worker';
import { handleSubscriptionVariantPurchaseWorker } from './subscription/handleSubscriptionVariantPurchase.worker';
import { createShopifyUpsellProductWorker } from './upsell/createShopifyUpsellProduct.worker';
import { generateInvoiceWorker } from './business/generateInvoice.worker';
import { closeBusinessWorker } from './business/closeBusiness.worker';
import { onboardingCompleteWorker } from './business/onboardingComplete.worker';
import { closeUserWorker } from './user/closeUser.worker';
import { sendEmailWorker } from './email/sendEmail.worker';
import { sendDailyEarningsWorker } from './email/sendDailyEarnings.worker';
import { removeFileFromGoogleWorker } from './utility/removeFileFromGoogle.worker';
import { syncWebhooksWorker } from './shopify/syncWebhooks.worker';
import { syncWebhooksForStoreWorker } from './shopify/syncWebhooksForStore.worker';
import { checkMissingShopifyOrdersWorker } from './shopify/checkMissingShopifyOrders.worker';
import { addTagsToCustomerWorker } from './shopify/addTagsToCustomer.worker';
import { updateDiscountCombinesWithWorker } from './shopify/updateDiscountCombinesWith.worker';
import { fulfillUpsellProductWorker } from './shopify/fulfillUpsellProduct.worker';
import { bulkQueryJobResolverWorker } from './shopify/bulkQueryJobResolver.worker';
import { clientStatSetupWorker } from './stats/clientStatSetup.worker';
import { clientHourlyStatSetupWorker } from './stats/clientHourlyStatSetup.worker';
import { clientDailyStatSetupWorker } from './stats/clientDailyStatSetup.worker';
import { clientWeeklyStatSetupWorker } from './stats/clientWeeklyStatSetup.worker';
import { clientMonthlyStatSetupWorker } from './stats/clientMonthlyStatSetup.worker';
import { calculateClientHourlyStatsWorker } from './stats/calculateClientHourlyStats.worker';
import { calculateClientDailyStatsWorker } from './stats/calculateClientDailyStats.worker';
import { calculateClientWeeklyStatsWorker } from './stats/calculateClientWeeklyStats.worker';
import { calculateClientMonthlyStatsWorker } from './stats/calculateClientMonthlyStats.worker';
import { calculateClientAnnualStatsWorker } from './stats/calculateClientAnnualStats.worker';
import { calculateClientTotalStatsWorker } from './stats/calculateClientTotalStats.worker';
import { lootHourlyStatSetupWorker } from './stats/lootHourlyStatSetup.worker';
import { lootDailyStatSetupWorker } from './stats/lootDailyStatSetup.worker';
import { lootWeeklyStatSetupWorker } from './stats/lootWeeklyStatSetup.worker';
import { lootMonthlyStatSetupWorker } from './stats/lootMonthlyStatSetup.worker';
import { calculateLootHourlyStatsWorker } from './stats/calculateLootHourlyStats.worker';
import { calculateLootDailyStatsWorker } from './stats/calculateLootDailyStats.worker';
import { calculateLootWeeklyStatsWorker } from './stats/calculateLootWeeklyStats.worker';
import { calculateLootMonthlyStatsWorker } from './stats/calculateLootMonthlyStats.worker';
import { calculateLootAnnualStatsWorker } from './stats/calculateLootAnnualStats.worker';
import { calculateLootTotalStatsWorker } from './stats/calculateLootTotalStats.worker';
import { testWorker } from './test/test.worker';

const logger = buildLogger();

const processors: Record<QueueName, Processor> = {
  // Test
  [QueueName.Test]: testWorker,
  // Shopify workers
  [QueueName.ShopifyHistoricalOrders]: getHistoricalOrdersWorker,
  [QueueName.ShopifyProductUpdate]: productUpdateWorker,
  [QueueName.ShopifyOrderPaid]: orderPaidWorker,
  [QueueName.ShopifyOrderFulfilled]: orderFulfilledWorker,
  [QueueName.ShopifyOrderUpdate]: orderUpdateWorker,
  [QueueName.ShopifyOrderProductProcessor]: orderProductProcessorWorker,
  [QueueName.ShopifyRefundOrder]: refundOrderWorker,
  [QueueName.ShopifyAddTagToOrder]: addTagToOrderWorker,
  [QueueName.ShopifyFulfillOrder]: fulfillOrderWorker,
  [QueueName.ShopifyDeleteProduct]: deleteProductWorker,
  [QueueName.ShopifyPublishProduct]: publishShopifyProductWorker,
  [QueueName.ShopifyCollectionUpdate]: collectionUpdateWorker,
  [QueueName.ShopifyDeleteCollection]: deleteCollectionWorker,
  [QueueName.ShopifyUserUpdate]: userUpdateWorker,
  [QueueName.ShopifyDeleteCustomer]: deleteCustomerWorker,
  [QueueName.ShopifyCustomerRedact]: customerRedactWorker,
  [QueueName.ShopifyCustomerDataRequest]: customerDataRequestWorker,
  [QueueName.ShopifyAppUninstalled]: appUninstalledWorker,
  [QueueName.ShopifyShopRedact]: shopRedactWorker,
  [QueueName.ShopifyDiscountCreated]: discountCreatedWorker,
  [QueueName.ShopifyDeleteDiscount]: deleteDiscountWorker,
  [QueueName.ShopifyUpdateDiscount]: updateDiscountWorker,
  // Discount workers
  [QueueName.DiscountExpire]: expireDiscountsWorker,
  [QueueName.DiscountUpdateInShopify]: updateDiscountInShopifyWorker,
  [QueueName.DiscountExpirationNotification]: discountExpirationNotificationWorker,
  [QueueName.DiscountAvailableNotification]: discountAvailableNotificationWorker,
  // Marketing workers
  [QueueName.MarketingSyncKlaviyo]: syncToKlaviyoWorker,
  [QueueName.MarketingSyncUserToPlatforms]: syncUserToMarketingPlatformWorker,
  [QueueName.MarketingSyncSendlane]: syncToSendlaneWorker,
  [QueueName.MarketingSyncAttentive]: syncToAttentiveWorker,
  [QueueName.MarketingSyncPostscript]: syncToPostscriptWorker,
  [QueueName.MarketingSyncOmnisend]: syncToOmnisendWorker,
  [QueueName.MarketingLowSyncUserToPlatforms]: lowSyncUserToMarketingPlatformWorker,
  // Order workers
  [QueueName.OrderUpsellProductPurchased]: upsellProductPurchasedWorker,
  [QueueName.OrderReturn]: orderReturnWorker,
  [QueueName.OrderHandleSubscriptionVariantPurchase]: handleSubscriptionVariantPurchaseWorker,
  // Upsell workers
  [QueueName.UpsellCreateShopifyUpsellProduct]: createShopifyUpsellProductWorker,
  // Business workers
  [QueueName.BusinessGenerateInvoice]: generateInvoiceWorker,
  [QueueName.BusinessClose]: closeBusinessWorker,
  [QueueName.BusinessOnboardingComplete]: onboardingCompleteWorker,
  // User workers
  [QueueName.UserClose]: closeUserWorker,
  // Email workers
  [QueueName.EmailSend]: sendEmailWorker,
  [QueueName.EmailSendDailyEarnings]: sendDailyEarningsWorker,
  // Utility workers
  [QueueName.UtilityRemoveFileFromGoogle]: removeFileFromGoogleWorker,
  // Additional Shopify workers
  [QueueName.ShopifySyncWebhooks]: syncWebhooksWorker,
  [QueueName.ShopifySyncWebhooksForStore]: syncWebhooksForStoreWorker,
  [QueueName.ShopifyAddTagsToCustomer]: addTagsToCustomerWorker,
  [QueueName.ShopifyUpdateDiscountCombinesWith]: updateDiscountCombinesWithWorker,
  [QueueName.ShopifyFulfillUpsellProduct]: fulfillUpsellProductWorker,
  [QueueName.ShopifyBulkQueryJobResolver]: bulkQueryJobResolverWorker,
  // Stats workers
  [QueueName.StatsClientStatSetup]: clientStatSetupWorker,
  [QueueName.StatsClientHourlyStatSetup]: clientHourlyStatSetupWorker,
  [QueueName.StatsClientDailyStatSetup]: clientDailyStatSetupWorker,
  [QueueName.StatsClientWeeklyStatSetup]: clientWeeklyStatSetupWorker,
  [QueueName.StatsClientMonthlyStatSetup]: clientMonthlyStatSetupWorker,
  [QueueName.StatsCalculateClientHourlyStats]: calculateClientHourlyStatsWorker,
  [QueueName.StatsCalculateClientDailyStats]: calculateClientDailyStatsWorker,
  [QueueName.StatsCalculateClientWeeklyStats]: calculateClientWeeklyStatsWorker,
  [QueueName.StatsCalculateClientMonthlyStats]: calculateClientMonthlyStatsWorker,
  [QueueName.StatsCalculateClientAnnualStats]: calculateClientAnnualStatsWorker,
  [QueueName.StatsCalculateClientTotalStats]: calculateClientTotalStatsWorker,
  [QueueName.StatsLootHourlyStatSetup]: lootHourlyStatSetupWorker,
  [QueueName.StatsLootDailyStatSetup]: lootDailyStatSetupWorker,
  [QueueName.StatsLootWeeklyStatSetup]: lootWeeklyStatSetupWorker,
  [QueueName.StatsLootMonthlyStatSetup]: lootMonthlyStatSetupWorker,
  [QueueName.StatsCalculateLootHourlyStats]: calculateLootHourlyStatsWorker,
  [QueueName.StatsCalculateLootDailyStats]: calculateLootDailyStatsWorker,
  [QueueName.StatsCalculateLootWeeklyStats]: calculateLootWeeklyStatsWorker,
  [QueueName.StatsCalculateLootMonthlyStats]: calculateLootMonthlyStatsWorker,
  [QueueName.StatsCalculateLootAnnualStats]: calculateLootAnnualStatsWorker,
  [QueueName.StatsCalculateLootTotalStats]: calculateLootTotalStatsWorker,
  // Cron workers
  [QueueName.CronSendDiscountExpirationNotifications]: sendDiscountExpirationNotificationsWorker,
  [QueueName.CronSendDiscountAvailableNotifications]: sendDiscountAvailableNotificationsWorker,
};

const connection = new IORedis(env.REDIS_URL);

const workers = queueCatalog.map((queue) => {
  const name = resolveQueueKey(queue.name, env.BULLMQ_PREFIX);
  logger.info({ queue: name }, 'Registering worker');
  return new Worker(name, processors[queue.name], {
    connection,
    concurrency: queue.concurrency
  });
});

const shutdown = async () => {
  logger.info('Shutting down workers...');
  await Promise.all(workers.map((worker) => worker.close()));
  await connection.quit();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
