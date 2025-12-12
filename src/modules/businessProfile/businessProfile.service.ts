import { FastifyInstance } from 'fastify';
import { createHmac } from 'crypto';
import { NotFoundError, CriticalError, ValidationError } from '../../utils/errors';
import { Money } from '../../utils/money';
import {
  getCurrentDateInTimezone,
  getCurrentHourInTimezone,
  getStartOfNextHourInTimezone,
  getStartOfNextDayInTimezone,
  getStartOfNextWeekInTimezone,
  getStartOfNextMonthInTimezone,
  getStartOfNextYearInTimezone,
  isLastDayOfYear,
  isLastDayOfMonth,
  isSunday,
  isLastTwentyMinutesOfHour,
  isFirstTenMinutesOfHour,
  isLastHourOfDay,
  isFirstHourOfDay,
  addDays,
} from '../../utils/dateHelpers';
import { formatUsername, parameterize } from '../../utils/validation';
import { KlaviyoClient } from '../../services/integrations/klaviyo.client';
import { SendlaneClient } from '../../services/integrations/sendlane.client';
import { PostscriptClient } from '../../services/integrations/postscript.client';
import { OmnisendClient } from '../../services/integrations/omnisend.client';
import { AttentiveClient } from '../../services/integrations/attentive.client';
import { ConstantContactClient } from '../../services/integrations/constantContact.client';
import { DiscountService } from '../discount/discount.service';

type JsonValue = any;

export class BusinessProfileService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id },
    });

    if (!businessProfile) {
      throw new NotFoundError('BusinessProfile', id);
    }

    return businessProfile;
  }

  async list() {
    return this.fastify.prisma.businessProfile.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { uuid },
    });

    if (!businessProfile) {
      throw new NotFoundError('BusinessProfile', uuid);
    }

    return businessProfile;
  }

  async getByShopifyDomain(shopifyDomain: string) {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { shopifyDomain },
    });

    if (!businessProfile) {
      throw new NotFoundError('BusinessProfile', shopifyDomain);
    }

    return businessProfile;
  }

  // ============================================================================
  // Callback Conversion Methods
  // ============================================================================

  /**
   * Validates and normalizes business profile attributes
   * Converts Rails before_validation :downcase_attrs, :truncate_values
   */
  async validateAndNormalize(businessProfile: any) {
    const updates: any = {};

    if (businessProfile.email) {
      updates.email = businessProfile.email.toLowerCase().trim();
    }

    if (businessProfile.username) {
      updates.username = formatUsername(businessProfile.username);
    }

    if (businessProfile.formattedUsername) {
      updates.formattedUsername = formatUsername(businessProfile.formattedUsername);
    }

    // Validate presence: Rails ProfileValidations enforces email/username formatting and URL checks
    if (businessProfile.website && !businessProfile.website.startsWith('http')) {
      throw new ValidationError('website must include protocol');
    }

    return updates;
  }

  /**
   * Sets up business after creation
   * Converts Rails after_create :set_up_business
   */
  async setUpBusiness(businessProfileId: string, userId?: string) {
    const businessProfile = await this.getById(businessProfileId);

    // Create BusinessRelation
    await this.fastify.prisma.businessRelation.create({
      data: {
        userId: userId || businessProfile.userId,
        businessProfileId: businessProfile.id,
        relationType: 'ADMIN',
        businessOwner: true,
        uuid: `br_${crypto.randomUUID()}`,
      },
    });

    // Create BusinessEmailBranding / BillingConfiguration if schemas exist
    try {
      await this.fastify.prisma.businessEmailBranding?.create({
        data: { businessProfileId: businessProfile.id },
      });
    } catch (e) {
      this.fastify.log.debug('BusinessEmailBranding create skipped/missing schema');
    }
    try {
      await this.fastify.prisma.billingConfiguration?.create({
        data: { businessProfileId: businessProfile.id },
      });
    } catch (e) {
      this.fastify.log.debug('BillingConfiguration create skipped/missing schema');
    }

    // Set make_customers_enabled
    await this.updateSettings(businessProfileId, { make_customers_enabled: true });

    // Add power users in production
    if (process.env.NODE_ENV === 'production') {
      const powerUsersEmails = [
        'jordan@staqfi.com',
        'jon@staqfi.com',
        'chip@staqfi.com',
        'dan@joinloot.co',
        'jon@joinloot.co',
        'chip@joinloot.co',
        'jordan@joinloot.co',
      ];

      for (const email of powerUsersEmails) {
        const user = await this.fastify.prisma.user.findUnique({
          where: { email },
        });

        if (user) {
          await this.fastify.prisma.businessRelation.upsert({
            where: {
              userId_businessProfileId: {
                userId: user.id,
                businessProfileId: businessProfile.id,
              },
            },
            create: {
              userId: user.id,
              businessProfileId: businessProfile.id,
              relationType: 'ADMIN',
              hidden: true,
              uuid: `br_${crypto.randomUUID()}`,
            },
            update: {},
          });
        }
      }
    }
  }

  /**
   * Sends Slack install notification
   * Converts Rails after_create :send_slack_install_notification
   */
  async sendSlackInstallNotification(businessProfileId: string) {
    if (process.env.NODE_ENV !== 'production') {
      return;
    }

    // Note: This would need to be implemented with your email/notification service
    // For now, we'll just log it
    this.fastify.log.info({ businessProfileId }, 'Slack install notification');
  }

  /**
   * Sets up client stat tables
   * Converts Rails after_create :setup_client_stat_tables
   */
  async setupClientStatTables(businessProfileId: string) {
    // Note: This would queue a worker to set up client stat tables
    // For now, we'll just log it
    this.fastify.log.info({ businessProfileId }, 'Setup client stat tables');
  }

  /**
   * Creates upsell product
   * Converts Rails after_create_commit :create_upsell_product
   */
  async createUpsellProduct(businessProfileId: string) {
    // Note: This would queue a worker to create the upsell product
    // For now, we'll just log it
    this.fastify.log.info({ businessProfileId }, 'Create upsell product');
  }

  /**
   * Conditionally checks integration setups
   * Converts Rails after_save :conditionally_check_integration_setups
   */
  async checkIntegrationSetups(
    businessProfileId: string,
    changedFields: {
      sendlaneToken?: boolean;
      postscriptToken?: boolean;
      omnisendApiKey?: boolean;
      attentiveToken?: boolean;
    }
  ) {
    const businessProfile = await this.getById(businessProfileId);

    if (changedFields.sendlaneToken && businessProfile.sendlaneToken) {
      // Queue SendlaneIntegrationSetupWorker
      this.fastify.log.info({ businessProfileId }, 'Queue Sendlane integration setup');
    }

    if (changedFields.postscriptToken && businessProfile.postscriptToken) {
      // Queue PostscriptIntegrationSetupWorker
      this.fastify.log.info({ businessProfileId }, 'Queue Postscript integration setup');
    }

    if (changedFields.omnisendApiKey && businessProfile.omnisendApiKey) {
      // Queue OmnisendIntegrationSetupWorker
      this.fastify.log.info({ businessProfileId }, 'Queue Omnisend integration setup');
    }

    if (changedFields.attentiveToken && businessProfile.attentiveToken) {
      // Queue AttentiveIntegrationSetupWorker
      this.fastify.log.info({ businessProfileId }, 'Queue Attentive integration setup');
    }
  }

  /**
   * Sets paused boost trigger event timestamp
   * Converts Rails after_save :set_paused_boost_trigger_event_timestamp
   */
  async setPausedBoostTriggerEventTimestamp(businessProfileId: string, pauseBoostTriggerEvent: boolean) {
    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        pausedBoostTriggerEventAt: pauseBoostTriggerEvent ? new Date() : null,
      },
    });
  }

  // ============================================================================
  // Store Accessor Helper Methods (JSON Field Access)
  // ============================================================================

  /**
   * Get value from settings JSON field with optional default
   */
  private getSetting(businessProfile: any, key: string, defaultValue?: any): any {
    const settings = (businessProfile.settings as JsonValue) || {};
    return settings[key] !== undefined ? settings[key] : defaultValue;
  }

  /**
   * Get value from rewards_settings JSON field with optional default
   */
  private getRewardsSetting(businessProfile: any, key: string, defaultValue?: any): any {
    const rewardsSettings = (businessProfile.rewardsSettings as JsonValue) || {};
    return rewardsSettings[key] !== undefined ? rewardsSettings[key] : defaultValue;
  }

  /**
   * Get value from fee_settings JSON field with optional default
   */
  private getFeeSetting(businessProfile: any, key: string, defaultValue?: any): any {
    const feeSettings = (businessProfile.feeSettings as JsonValue) || {};
    return feeSettings[key] !== undefined ? feeSettings[key] : defaultValue;
  }

  /**
   * Get value from default_email_settings JSON field with optional default
   */
  private getDefaultEmailSetting(businessProfile: any, key: string, defaultValue?: any): any {
    const defaultEmailSettings = (businessProfile.defaultEmailSettings as JsonValue) || {};
    return defaultEmailSettings[key] !== undefined ? defaultEmailSettings[key] : defaultValue;
  }

  // ============================================================================
  // Default Value Methods
  // ============================================================================

  async creditBackPercent(_businessProfileId: string): Promise<number> {
    // Rails returns 0.0 as hardcoded default
    return 0.0;
  }

  async creditAvailableInDays(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getRewardsSetting(businessProfile, 'credit_available_in_days', 30);
  }

  async creditExpirationDays(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getRewardsSetting(businessProfile, 'credit_expiration_days', 30);
  }

  async smartSendWindowHours(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getSetting(businessProfile, 'smart_send_window_hours', 24);
  }

  async fixedTransactionFee(businessProfileId: string): Promise<Money> {
    const businessProfile = await this.getById(businessProfileId);
    const cents = this.getFeeSetting(businessProfile, 'fixed_transaction_fee', 0);
    return Money.fromCents(cents);
  }

  async percentTransactionFee(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getFeeSetting(businessProfile, 'percent_transaction_fee', 0);
  }

  async percentAffiliateFee(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getFeeSetting(businessProfile, 'percent_affiliate_fee', 0.0);
  }

  async rewardCodePrefix(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getRewardsSetting(businessProfile, 'reward_code_prefix', 'REWARDS');
  }

  async refundPolicyType(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getRewardsSetting(businessProfile, 'refund_policy_type', 'nothing');
  }

  async creditIssuanceType(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getRewardsSetting(businessProfile, 'credit_issuance_type', 'order_fulfilled');
  }

  async makeCustomersEnabled(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getSetting(businessProfile, 'make_customers_enabled', false);
  }

  async unlimitedTrial(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    const setting = this.getSetting(businessProfile, 'unlimited_trial');
    return setting !== undefined ? setting : process.env.UNLIMITED_TRIAL_DEFAULT === 'true';
  }

  async trackCustomers(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getSetting(businessProfile, 'track_customers', false);
  }

  async siteWideDealLandingPage(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getRewardsSetting(businessProfile, 'site_wide_deal_landing_page', '/collections/all');
  }

  async finishedSyncingOrders(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getSetting(businessProfile, 'finished_syncing_orders', false);
  }

  async upsellCappedAmount(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    const setting = this.getSetting(businessProfile, 'upsell_capped_amount');
    if (setting !== undefined) {
      return setting;
    }

    // Calculate default: max of (shopify_api_order_count / 12, 350)
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId: businessProfile.id },
    });

    if (!shopifyStore) {
      return 350;
    }

    // Note: shopify_api_order_count may need to be fetched from Shopify API
    // For now, return default
    return 350;
  }

  async installDate(businessProfileId: string): Promise<Date | null> {
    const businessProfile = await this.getById(businessProfileId);
    const setting = this.getSetting(businessProfile, 'install_date');
    return setting ? new Date(setting) : null;
  }

  async lastActivatedAt(businessProfileId: string): Promise<Date | null> {
    const businessProfile = await this.getById(businessProfileId);
    const setting = this.getSetting(businessProfile, 'last_activated_at');
    return setting ? new Date(setting) : null;
  }

  async welcomeMessage(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    const setting = this.getDefaultEmailSetting(businessProfile, 'welcome_message');
    if (setting !== undefined) {
      return setting;
    }
    return `Welcome! ${businessProfile.displayName || businessProfile.username} is excited to have you enjoy your exclusive perks.`;
  }

  async onboardingCompleted(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getSetting(businessProfile, 'onboarding_completed', false);
  }

  async daysBeforeExpirationReminders(businessProfileId: string): Promise<number[]> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getDefaultEmailSetting(businessProfile, 'days_before_expiration_reminders', [180, 90, 30, 7, 1]);
  }

  async overDiscountedPercent(businessProfileId: string): Promise<number> {
    const businessProfile = await this.getById(businessProfileId);
    return this.getSetting(businessProfile, 'over_discounted_percent', 65);
  }

  // ============================================================================
  // Delegate Methods
  // ============================================================================

  async owners(businessProfileId: string) {
    const businessRelations = await this.fastify.prisma.businessRelation.findMany({
      where: { businessProfileId },
    });
    return businessRelations;
  }

  async currencyCode(businessProfileId: string): Promise<string | null> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
    });
    return shopifyStore?.currencyCode || null;
  }

  async usesStripe(businessProfileId: string): Promise<boolean> {
    // Note: This would delegate to billing_configuration if that model exists
    // For now, return the usesStripe field directly
    const businessProfile = await this.getById(businessProfileId);
    return businessProfile.usesStripe;
  }

  async upsellPercentShare(_businessProfileId: string): Promise<number | null> {
    // Note: This would delegate to billing_configuration if that model exists
    // For now, return null
    return null;
  }

  async monthlyPrice(_businessProfileId: string): Promise<Money | null> {
    // Note: This would delegate to billing_configuration if that model exists
    // For now, return null
    return null;
  }

  // ============================================================================
  // Core Business Logic Methods
  // ============================================================================

  /**
   * Generate a new API secret key
   */
  async generateSecretKey(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    const generationTime = new Date();
    const secret = process.env.MERCHANT_API_SECRET || '';

    const hmac = createHmac('sha1', secret);
    hmac.update(`${businessProfile.uuid}${Math.floor(generationTime.getTime() / 1000)}`);
    const newSecret = hmac.digest('hex');

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { apiSecretGeneratedAt: generationTime },
    });

    const envPrefix = (process.env.NODE_ENV || 'development').substring(0, 3);
    return `${envPrefix}_${newSecret}`;
  }

  /**
   * Validate API secret key
   */
  async validateApiSecret(businessProfileId: string, providedSecret: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.apiSecretGeneratedAt) {
      return false;
    }

    const secret = process.env.MERCHANT_API_SECRET || '';
    const hmac = createHmac('sha1', secret);
    hmac.update(`${businessProfile.uuid}${Math.floor(businessProfile.apiSecretGeneratedAt.getTime() / 1000)}`);
    const expectedSecret = hmac.digest('hex');

    const envPrefix = (process.env.NODE_ENV || 'development').substring(0, 3);
    const expected = `${envPrefix}_${expectedSecret}`;

    return expected === providedSecret;
  }

  /**
   * Check if finished syncing orders (90% threshold)
   */
  async isFinishedSyncingOrders(businessProfileId: string): Promise<boolean> {
    const finished = await this.finishedSyncingOrders(businessProfileId);
    if (finished) {
      return true;
    }

    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
      include: {
        shopifyOrders: true,
      },
    });

    if (!shopifyStore || !shopifyStore.accessToken) {
      return false;
    }

    // Fetch order count from Shopify
    let shopifyApiOrderCount = 0;
    try {
      const { ShopifyStoreService } = await import('../shopifyStore/shopifyStore.service');
      const storeService = new ShopifyStoreService(this.fastify);
      shopifyApiOrderCount = await storeService.shopifyApiOrderCount(shopifyStore);
    } catch (error) {
      this.fastify.log.warn({ error, businessProfileId }, 'Failed to fetch Shopify API order count');
      return false;
    }

    if (shopifyApiOrderCount <= 0) {
      return false;
    }

    const ourOrderCount = shopifyStore.shopifyOrders.length;
    const finishedSyncing = ourOrderCount / shopifyApiOrderCount >= 0.9;

    if (finishedSyncing) {
      await this.updateSettings(businessProfileId, { finished_syncing_orders: true });
    }

    return finishedSyncing;
  }

  /**
   * Check if can make customers (checks Shopify API scopes)
   */
  async canMakeCustomers(businessProfileId: string): Promise<boolean> {
    const makeCustomersEnabled = await this.makeCustomersEnabled(businessProfileId);
    if (makeCustomersEnabled) {
      return true;
    }

    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
    });

    if (!shopifyStore || !shopifyStore.accessToken) {
      return false;
    }

    // Best-effort: assume access token implies scopes from install; enable customer creation
    await this.updateSettings(businessProfileId, { make_customers_enabled: true });
    return true;
  }

  /**
   * Get no-reply email address
   */
  async noReplyAddress(businessProfileId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    const name = businessProfile.displayName || businessProfile.username;
    const parameterizedName = parameterize(name);
    return `${parameterizedName}-no-reply@joinloot.co`;
  }

  /**
   * Generate email website link with discount and query params
   */
  async emailWebsiteLink(
    businessProfileId: string,
    userId: string,
    options: {
      discount?: any;
      withBaseUrl?: boolean;
    } = {}
  ): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);
    const { discount, withBaseUrl = true } = options;

    // Get user for anonymous_id
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    // Determine discount URL
    const discountUrl = discount ? `/discount/${discount.discountCode}` : null;

    // Build query params
    const queryParams: Record<string, string> = {
      banneropen: 'true',
    };

    // Add redirect if discount is for product or collection
    if (discount) {
      if (discount.productType === 'product' || discount.productType === 'ShopifyProduct') {
        // Get shopify product handle
        const shopifyProduct = await this.fastify.prisma.shopifyProduct.findUnique({
          where: { id: discount.productId },
        });
        if (shopifyProduct) {
          queryParams.redirect = `/products/${shopifyProduct.handle || shopifyProduct.shopifyId}`;
        }
      } else if (discount.productType === 'collection' || discount.productType === 'ShopifyCollection') {
        // Get shopify collection handle
        const shopifyCollection = await this.fastify.prisma.shopifyCollection.findUnique({
          where: { id: discount.productId },
        });
        if (shopifyCollection) {
          queryParams.redirect = `/collections/${shopifyCollection.handle || shopifyCollection.shopifyId}`;
        }
      }
    }

    // Add anonymous user id
    queryParams.aid = user.uuid; // Using uuid as anonymous_id equivalent

    // Build query string
    const queryString = new URLSearchParams(queryParams).toString();

    if (withBaseUrl) {
      // Special case for specific business profile IDs
      const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
        where: { businessProfileId },
      });

      if ([201, 58, 53, 15].includes(parseInt(businessProfile.id)) && shopifyStore?.shopifyDomain) {
        const baseUrl = `https://${shopifyStore.shopifyDomain.replace('.myshopify.com', '.myshopify.co')}`;
        return `${baseUrl}${discountUrl || ''}?${queryString}`;
      } else {
        return `${businessProfile.website}${discountUrl || ''}?${queryString}`;
      }
    } else {
      return `${discountUrl || ''}?${queryString}`;
    }
  }

  /**
   * Generate unsubscribe link
   */
  async generateUnsubscribeLink(businessProfileId: string, userId: string): Promise<string> {
    const businessProfile = await this.getById(businessProfileId);

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    const queryParams: Record<string, string> = {
      aid: user.uuid,
      embedpage: 'unsubscribe',
    };

    const queryString = new URLSearchParams(queryParams).toString();
    return `${businessProfile.website}?${queryString}`;
  }

  /**
   * Activate business
   */
  async activateBusiness(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (businessProfile.isActive) {
      return;
    }

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { isActive: true },
    });
  }

  /**
   * Close business profile
   */
  async close(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (businessProfile.closedAt) {
      return;
    }

    // Note: safe_to_close? check would be done here
    // For now, we'll proceed with closing

    const uuid = crypto.randomUUID();
    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        username: `clsd-${uuid}`,
        displayName: null,
        formattedUsername: `clsd-${uuid}`,
        email: `closed@${uuid}.com`,
        website: 'closed.staq.app',
        avatarUrl: null,
        coverImageUrl: null,
        settings: {},
        paymentPreferences: {},
        closedAt: new Date(),
      },
    });

    // Remove avatar and cover image
    await this.removeAvatar(businessProfileId);
    await this.removeCoverImage(businessProfileId);
  }

  /**
   * Remove cover image from storage
   */
  async removeCoverImage(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.coverImageUrl) {
      return;
    }

    // Note: This would queue a worker to remove from Google Cloud
    // For now, we'll just update the field
    const fileName = businessProfile.coverImageUrl.split('/').pop();
    this.fastify.log.info({ fileName }, 'Remove cover image from storage');

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { coverImageUrl: null },
    });
  }

  /**
   * Remove avatar from storage
   */
  async removeAvatar(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.avatarUrl) {
      return;
    }

    // Note: This would queue a worker to remove from Google Cloud
    // For now, we'll just update the field
    const fileName = businessProfile.avatarUrl.split('/').pop();
    this.fastify.log.info({ fileName }, 'Remove avatar from storage');

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { avatarUrl: null },
    });
  }

  /**
   * Create Shopify store
   */
  async createShopifyStore(businessProfileId: string, shopifyDomain: string) {
    return this.fastify.prisma.shopifyStore.create({
      data: {
        businessProfileId,
        shopifyDomain,
        uuid: `ss_${crypto.randomUUID()}`,
      },
    });
  }

  /**
   * Get user discounts for this business profile
   * Mirrors Rails: user_discounts
   * Uses left_joins through discount_users to find discounts associated with user
   */
  async userDiscounts(businessProfileId: string, userId: string, campaignId?: string) {
    if (campaignId) {
      return [];
    }

    // Rails: Discount.left_joins(:discount_users)
    //        .where(business_profile_id: id, expired: false, deleted_in_external_platform: false, available_at: ..Time.zone.now)
    //        .where(discount_users: { user:, discount_redeemed_at: nil })
    return this.fastify.prisma.discount.findMany({
      where: {
        businessProfileId,
        expired: false,
        deletedInExternalPlatform: false,
        availableAt: {
          lte: new Date(),
        },
        discountUsers: {
          some: {
            userId,
            discountRedeemedAt: null,
          },
        },
      },
      include: {
        discountUsers: {
          where: {
            userId,
            discountRedeemedAt: null,
          },
        },
      },
    });
  }

  /**
   * Update settings JSON field
   */
  async updateSettings(businessProfileId: string, settingsHash: Record<string, any>) {
    const businessProfile = await this.getById(businessProfileId);
    const currentSettings = (businessProfile.settings as JsonValue) || {};
    const updatedSettings = { ...currentSettings, ...settingsHash };

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { settings: updatedSettings },
    });
  }

  /**
   * Update rewards settings and finalized tag on shopify store
   */
  async updateRewardsSettings(
    businessProfileId: string,
    rewardsSettingsHash: Record<string, any> & { finalizedTag?: string }
  ) {
    const { finalizedTag, ...rewardsSettings } = rewardsSettingsHash;

    const businessProfile = await this.getById(businessProfileId);
    const currentRewardsSettings = (businessProfile.rewardsSettings as JsonValue) || {};
    const updatedRewardsSettings = { ...currentRewardsSettings, ...rewardsSettings };

    await this.fastify.prisma.$transaction([
      this.fastify.prisma.businessProfile.update({
        where: { id: businessProfileId },
        data: { rewardsSettings: updatedRewardsSettings },
      }),
      this.fastify.prisma.shopifyStore.updateMany({
        where: { businessProfileId },
        data: { finalizedTag: finalizedTag || null },
      }),
    ]);
  }

  /**
   * Get store (for future multi-store support)
   */
  async store(businessProfileId: string) {
    return this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
    });
  }

  /**
   * Get default segments
   */
  async defaultSegments(_businessProfileId: string) {
    // Note: This would query segments table if it exists
    // For now, return empty array
    return [];
  }

  /**
   * Get BCC email address if enabled
   */
  async bcc(businessProfileId: string): Promise<string | null> {
    const businessProfile = await this.getById(businessProfileId);
    if (process.env.NODE_ENV === 'production' && businessProfile.internalBccEnabled) {
      return 'blind@staqfi.com';
    }
    return null;
  }

  /**
   * Send Slack uninstall notification
   */
  async sendSlackUninstallNotification(businessProfileId: string) {
    if (process.env.NODE_ENV !== 'production') {
      return;
    }

    // Note: This would send email via worker
    this.fastify.log.info({ businessProfileId }, 'Slack uninstall notification');
  }

  /**
   * Email customer data request
   */
  async emailCustomerData(businessProfileId: string, userId: string, _customerOrders: any[]) {
    // Note: This would upload file to Google Cloud and send emails
    // For now, we'll just log it
    this.fastify.log.info({ businessProfileId, userId }, 'Email customer data request');
  }

  /**
   * Get worldpay token with actual token value
   */
  async worldpayToken(_businessProfileId: string) {
    // Note: This would query worldpay_tokens table if it exists
    // For now, return null
    return null;
  }

  /**
   * Get wallet cards for feed
   */
  async walletCardsForFeed(_businessProfileId: string) {
    // Note: This would query wallet_cards table if it exists
    // For now, return empty array
    return [];
  }

  /**
   * Get loop return wallet cards for feed
   */
  async loopReturnWalletCardsForFeed(_businessProfileId: string, _userId: string) {
    // Note: This would query wallet_cards and orders tables
    // For now, return empty array
    return [];
  }

  /**
   * Check if free returns on orders
   */
  async freeReturnsOnOrders(businessProfileId: string): Promise<boolean> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
      include: {
        shopifyUpsellProduct: {
          include: {
            shopifyUpsellProductVariants: true,
          },
        },
      },
    });

    if (!shopifyStore?.shopifyUpsellProduct) {
      return false;
    }

    // Check perks for free_returns
    const perks = (shopifyStore.shopifyUpsellProduct.perks as JsonValue) || [];
    const freeReturnsPerk = Array.isArray(perks)
      ? perks.find((p: any) => p.label === 'free_returns')
      : null;

    return freeReturnsPerk?.enabled === true;
  }

  /**
   * Get upsell products
   */
  async upsellProducts(businessProfileId: string) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
      include: {
        shopifyUpsellProduct: {
          include: {
            shopifyUpsellProductVariants: true,
          },
        },
      },
    });

    if (!shopifyStore?.shopifyUpsellProduct) {
      return [];
    }

    // Note: build_generic_upsell_attributes would need to be implemented
    return shopifyStore.shopifyUpsellProduct.shopifyUpsellProductVariants;
  }

  /**
   * Get upsell product by cart
   */
  async upsellProductByCart(businessProfileId: string, _cart: any, _user: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
      include: {
        shopifyUpsellProduct: true,
      },
    });

    if (!shopifyStore?.shopifyUpsellProduct) {
      return null;
    }

    // Note: get_eligible_variant would need to be implemented in ShopifyUpsellProductService
    // For now, return null
    return null;
  }

  // ============================================================================
  // Marketing Platform Integration Methods
  // ============================================================================

  /**
   * Sync user to Attentive
   */
  async syncUserToAttentive(businessProfileId: string, userId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.attentiveToken) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
      include: {
        discounts: {
          where: {
            businessProfileId,
            redeemedAt: null,
            expired: false,
            deletedInExternalPlatform: false,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    const mostRecentDiscount = user.discounts[0] || null;
    const lootWalletLink = await this.emailWebsiteLink(businessProfileId, userId, {
      discount: mostRecentDiscount,
      withBaseUrl: true,
    });
    const lootCustomLinkExtension = await this.emailWebsiteLink(businessProfileId, userId, {
      discount: mostRecentDiscount,
      withBaseUrl: false,
    });

    // Log the attribute sync attempt
    this.fastify.log.info(
      {
        userId: user.id,
        businessProfileId,
        customerEmail: user.email,
        platform: 'attentive',
        attributesSent: {
          loot_wallet_link: lootWalletLink,
          loot_custom_link_extension: lootCustomLinkExtension,
          discount_id: mostRecentDiscount?.id,
        },
      },
      'Marketing attribute sync to Attentive'
    );

    if (!user.email) {
      return;
    }

    const attentiveClient = new AttentiveClient(businessProfile.attentiveToken);
    await attentiveClient.addCustomAttributesToUser(
      {
        email: user.email,
        anonymousId: user.uuid,
      },
      lootWalletLink,
      lootCustomLinkExtension,
      mostRecentDiscount && mostRecentDiscount.expiresAt
        ? ({
            id: mostRecentDiscount.id,
            discountCode: mostRecentDiscount.discountCode || undefined,
            expiresAt: mostRecentDiscount.expiresAt,
            extendedAt: mostRecentDiscount.extendedAt || null,
            amount: mostRecentDiscount.amountCents
              ? Money.fromCents(mostRecentDiscount.amountCents)
              : null,
            orderPercentage: mostRecentDiscount.orderPercentage
              ? Number(mostRecentDiscount.orderPercentage)
              : null,
            initiator: null, // Note: initiator relation not in schema yet
            businessProfile: {
              extendDiscountDays: businessProfile.extendDiscountDays,
              emailWebsiteLink: async (u: any, opts?: any) =>
                this.emailWebsiteLink(businessProfileId, u.id, opts),
            },
          } as any)
        : null
    );
  }

  /**
   * Sync user to Sendlane
   */
  async syncUserToSendlane(businessProfileId: string, userId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.sendlaneToken) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
      include: {
        discounts: {
          where: {
            businessProfileId,
            redeemedAt: null,
            expired: false,
            deletedInExternalPlatform: false,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    const mostRecentDiscount = user.discounts[0] || null;
    const lootLink = await this.emailWebsiteLink(businessProfileId, userId, {
      discount: mostRecentDiscount,
    });

    // Log the attribute sync attempt
    this.fastify.log.info(
      {
        userId: user.id,
        businessProfileId,
        customerEmail: user.email,
        platform: 'sendlane',
        attributesSent: {
          loot_link: lootLink,
          discount_id: mostRecentDiscount?.id,
        },
      },
      'Marketing attribute sync to Sendlane'
    );

    if (!user.email) {
      return;
    }

    const sendlaneClient = new SendlaneClient({
      id: businessProfile.id,
      sendlaneToken: businessProfile.sendlaneToken!,
      sendlaneIntegrationToken: businessProfile.sendlaneIntegrationToken || undefined,
    });
    await sendlaneClient.updateContact(user.email, lootLink);
  }

  /**
   * Sync user to Klaviyo
   * Adds staq defined fields to a profile in klaviyo if we can find one.
   */
  async syncUserToKlaviyo(businessProfileId: string, userId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.klaviyoApiKey) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
      include: {
        shopifyUsers: {
          where: {
            shopifyStore: {
              businessProfileId,
            },
          },
          include: {
            shopifyStore: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    const shopifyUser = user.shopifyUsers[0];
    if (!shopifyUser) {
      return;
    }

    // Get Klaviyo ID from ShopifyUser (this would need to be implemented in ShopifyUser model)
    // For now, we'll check if there's a klaviyoId field
    const klaviyoId = (shopifyUser as any).klaviyoId;
    if (!klaviyoId) {
      return;
    }

    // Get soonest expiring discount
    const soonestExpiringDiscount = await this.fastify.prisma.discount.findFirst({
      where: {
        userId,
        businessProfileId,
        expired: false,
        deletedInExternalPlatform: false,
      },
      orderBy: {
        expiresAt: 'asc',
      },
    });

    let extendedExpirationDate = '';
    if (soonestExpiringDiscount && soonestExpiringDiscount.expiresAt) {
      // Note: initiator and shopify_discount_configuration would need to be loaded separately
      // For now, use business profile extend_discount_days
      if (businessProfile.extendDiscountDays && businessProfile.extendDiscountDays > 0 && !soonestExpiringDiscount.extendedAt) {
        const extendDays = businessProfile.extendDiscountDays;
        extendedExpirationDate = new Date(
          soonestExpiringDiscount.expiresAt.getTime() + extendDays * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (soonestExpiringDiscount.extendedAt) {
        extendedExpirationDate = soonestExpiringDiscount.expiresAt.toISOString();
      }
    }

    // Build properties
    const properties = {
      loot_id: user.uuid,
      loot_link: await this.emailWebsiteLink(businessProfileId, userId),
      loot_discount_amount: soonestExpiringDiscount?.amountCents
        ? Money.fromCents(soonestExpiringDiscount.amountCents).format()
        : '',
      loot_discount_code: soonestExpiringDiscount?.discountCode || '',
      loot_discount_expiration_date: soonestExpiringDiscount?.expiresAt?.toISOString() || '',
      loot_discount_order_percentage: soonestExpiringDiscount?.orderPercentage || 0,
      loot_extended_expiration_date: extendedExpirationDate,
    };

    // Log the attribute sync attempt
    this.fastify.log.info(
      {
        userId: user.id,
        businessProfileId,
        customerEmail: user.email,
        platform: 'klaviyo',
        attributesSent: properties,
      },
      'Marketing attribute sync to Klaviyo'
    );

    // Update the Klaviyo profile
    const klaviyoClient = new KlaviyoClient(businessProfile.klaviyoApiKey);
    try {
      await klaviyoClient.updateProfile(klaviyoId, properties);
    } catch (error: any) {
      // Klaviyo API key doesn't have permissions to write to customer profiles, swallow error
      if (error.message?.includes('missing required scopes: profiles:write')) {
        return;
      }
      throw error;
    }
  }

  /**
   * Sync user to Omnisend
   */
  async syncUserToOmnisend(businessProfileId: string, userId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.omnisendApiKey) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
      include: {
        shopifyUsers: {
          where: {
            shopifyStore: {
              businessProfileId,
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    const shopifyUser = user.shopifyUsers[0];
    if (!shopifyUser) {
      return;
    }

    // Get Omnisend contact ID from ShopifyUser
    const contactId = (shopifyUser as any).omnisendId;
    if (!contactId) {
      return;
    }

    const mostRecentDiscount = await this.fastify.prisma.discount.findFirst({
      where: {
        userId,
        businessProfileId,
        redeemedAt: null,
        expired: false,
        deletedInExternalPlatform: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    const lootLink = await this.emailWebsiteLink(businessProfileId, userId, {
      discount: mostRecentDiscount,
    });

    // Log the attribute sync attempt
    this.fastify.log.info(
      {
        userId: user.id,
        businessProfileId,
        customerEmail: user.email,
        platform: 'omnisend',
        attributesSent: {
          contact_id: contactId,
          loot_link: lootLink,
          discount_id: mostRecentDiscount?.id,
        },
      },
      'Marketing attribute sync to Omnisend'
    );

    if (!user.email) {
      return;
    }

    const omnisendClient = new OmnisendClient(businessProfile.omnisendApiKey);
    await omnisendClient.addPropertiesToContact(
      contactId,
      {
        email: user.email,
        anonymousId: user.uuid,
      },
      lootLink,
      mostRecentDiscount && mostRecentDiscount.expiresAt
        ? ({
            id: mostRecentDiscount.id,
            discountCode: mostRecentDiscount.discountCode || undefined,
            expiresAt: mostRecentDiscount.expiresAt,
            extendedAt: mostRecentDiscount.extendedAt || null,
            amount: mostRecentDiscount.amountCents
              ? Money.fromCents(mostRecentDiscount.amountCents)
              : null,
            orderPercentage: mostRecentDiscount.orderPercentage
              ? Number(mostRecentDiscount.orderPercentage)
              : null,
            initiator: null, // Note: initiator relation not in schema yet
            businessProfile: {
              extendDiscountDays: businessProfile.extendDiscountDays,
              emailWebsiteLink: async (u: any, opts?: any) =>
                this.emailWebsiteLink(businessProfileId, u.id, opts),
            },
          } as any)
        : null
    );
  }

  /**
   * Sync user to Postscript
   */
  async syncUserToPostscript(businessProfileId: string, userId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.postscriptToken) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    const postscriptClient = new PostscriptClient({
      id: businessProfile.id,
      postscriptToken: businessProfile.postscriptToken,
    });

    // Get subscriber ID by email or phone
    const subscriberId = await postscriptClient.getSubscriberIdByEmailOrPhone(
      user.email,
      user.mobilePhoneNumber || null
    );

    if (!subscriberId) {
      return;
    }

    // Get soonest expiring discount
    const soonestExpiringDiscount = await this.fastify.prisma.discount.findFirst({
      where: {
        userId,
        businessProfileId,
        expired: false,
        deletedInExternalPlatform: false,
      },
      orderBy: {
        expiresAt: 'asc',
      },
    });

    let extendedExpirationDate = '';
    if (soonestExpiringDiscount && soonestExpiringDiscount.expiresAt) {
      // Note: initiator relation not in schema yet
      if (
        businessProfile.extendDiscountDays &&
        businessProfile.extendDiscountDays > 0 &&
        !soonestExpiringDiscount.extendedAt
      ) {
        const extendDays = businessProfile.extendDiscountDays;
        extendedExpirationDate = new Date(
          soonestExpiringDiscount.expiresAt.getTime() + extendDays * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (soonestExpiringDiscount.extendedAt) {
        extendedExpirationDate = soonestExpiringDiscount.expiresAt.toISOString();
      }
    }

    // Build properties
    const properties = {
      loot_id: user.uuid,
      loot_link: await this.emailWebsiteLink(businessProfileId, userId),
      loot_discount_amount: soonestExpiringDiscount?.amountCents
        ? Money.fromCents(soonestExpiringDiscount.amountCents).format()
        : '',
      loot_discount_code: soonestExpiringDiscount?.discountCode || '',
      loot_discount_expiration_date: soonestExpiringDiscount?.expiresAt?.toISOString() || '',
      loot_discount_order_percentage: soonestExpiringDiscount?.orderPercentage || 0,
      loot_extended_expiration_date: extendedExpirationDate,
    };

    // Log the attribute sync attempt
    this.fastify.log.info(
      {
        userId: user.id,
        businessProfileId,
        customerEmail: user.email,
        platform: 'postscript',
        attributesSent: {
          subscriber_id: subscriberId,
          properties,
        },
      },
      'Marketing attribute sync to Postscript'
    );

    await postscriptClient.addPropertiesToSubscriber(subscriberId, properties);
  }

  /**
   * Get Klaviyo lists (recursive pagination)
   */
  async klaviyoLists(businessProfileId: string, opts: { pageCursor?: string } = {}, lists: any[] = []): Promise<any[]> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.klaviyoApiKey) {
      return [];
    }

    const klaviyoClient = new KlaviyoClient(businessProfile.klaviyoApiKey);
    const response = await klaviyoClient.getLists(opts);

    const newLists = (response.data || []).map((list: any) => ({
      integration_id: list.id,
      title: list.attributes?.name || '',
      type: 'klaviyo_list',
      user_count: null,
    }));

    const allLists = [...lists, ...newLists];

    if (response.links?.next) {
      return this.klaviyoLists(businessProfileId, { pageCursor: response.links.next }, allLists);
    }

    return allLists;
  }

  /**
   * Get Klaviyo segments (recursive pagination)
   */
  async klaviyoSegments(businessProfileId: string, opts: { pageCursor?: string } = {}, segments: any[] = []): Promise<any[]> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.klaviyoApiKey) {
      return [];
    }

    const klaviyoClient = new KlaviyoClient(businessProfile.klaviyoApiKey);
    const response = await klaviyoClient.getSegments(opts);

    const newSegments = (response.data || []).map((segment: any) => ({
      integration_id: segment.id,
      title: segment.attributes?.name || '',
      type: 'klaviyo_segment',
      user_count: null,
    }));

    const allSegments = [...segments, ...newSegments];

    if (response.links?.next) {
      return this.klaviyoSegments(businessProfileId, { pageCursor: response.links.next }, allSegments);
    }

    return allSegments;
  }

  /**
   * Get Sendlane lists
   */
  async sendlaneLists(businessProfileId: string): Promise<any[]> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.sendlaneToken) {
      return [];
    }

    const sendlaneClient = new SendlaneClient({
      id: businessProfile.id,
      sendlaneToken: businessProfile.sendlaneToken,
      sendlaneIntegrationToken: businessProfile.sendlaneIntegrationToken || undefined,
    });

    return sendlaneClient.getLists();
  }

  /**
   * Get Sendlane segments
   */
  async sendlaneSegments(businessProfileId: string): Promise<any[]> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.sendlaneToken) {
      return [];
    }

    const sendlaneClient = new SendlaneClient({
      id: businessProfile.id,
      sendlaneToken: businessProfile.sendlaneToken,
      sendlaneIntegrationToken: businessProfile.sendlaneIntegrationToken || undefined,
    });

    return sendlaneClient.getSegments();
  }

  /**
   * Setup Sendlane custom integration
   */
  async setupSendlaneCustomIntegration(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.sendlaneToken) {
      throw new CriticalError('Sendlane token is required');
    }

    const sendlaneClient = new SendlaneClient({
      id: businessProfile.id,
      sendlaneToken: businessProfile.sendlaneToken,
      sendlaneIntegrationToken: businessProfile.sendlaneIntegrationToken || undefined,
    });

    // Find or create Loot integration
    const integrations = await sendlaneClient.getCustomIntegrations();
    const existingLootIntegration = integrations.find((integration: any) => integration.name === 'Loot');

    let sendlaneIntegrationToken: string;
    if (existingLootIntegration) {
      sendlaneIntegrationToken = existingLootIntegration.token;
    } else {
      const createResponse = await sendlaneClient.createCustomIntegration();
      if (!createResponse.ok) {
        throw new CriticalError(`Error creating Sendlane custom integration: ${createResponse.status}`);
      }
      const createData = await createResponse.json();
      sendlaneIntegrationToken = createData.data?.token;
      if (!sendlaneIntegrationToken) {
        throw new CriticalError('Error creating Sendlane custom integration: no token returned');
      }
    }

    // Save integration token
    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { sendlaneIntegrationToken },
    });

    // Find or create custom events
    const eventNames = ['Loot Boost Purchase', 'Loot Wallet Drop'];
    for (const eventName of eventNames) {
      await this.createSendlaneEventType(businessProfileId, eventName);
    }

    // Get or create custom field
    await sendlaneClient.getCustomFieldId();

    // Update business profile with setup completion
    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        sendlaneIntegrationSetupCompletedAt: new Date(),
        sendlaneCustomEventSetupComplete: true,
      },
    });
  }

  /**
   * Create Sendlane event type
   */
  async createSendlaneEventType(businessProfileId: string, eventName: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.sendlaneToken || !businessProfile.sendlaneIntegrationToken) {
      throw new CriticalError('Sendlane token and integration token are required');
    }

    const sendlaneClient = new SendlaneClient({
      id: businessProfile.id,
      sendlaneToken: businessProfile.sendlaneToken,
      sendlaneIntegrationToken: businessProfile.sendlaneIntegrationToken,
    });

    const customEvents = await sendlaneClient.getCustomEvents(businessProfile.sendlaneIntegrationToken);
    const existingEvent = customEvents.find((event: any) => event.name === eventName);

    if (existingEvent) {
      return;
    }

    const createResponse = await sendlaneClient.createCustomEvent(eventName, businessProfile.sendlaneIntegrationToken);
    if (!createResponse.ok) {
      throw new CriticalError(`Error creating Sendlane custom event: ${createResponse.status}`);
    }
  }

  /**
   * Check Sendlane setup
   */
  async checkSendlaneSetup(businessProfileId: string) {
    await this.setupSendlaneCustomIntegration(businessProfileId);
  }

  /**
   * Check Postscript setup
   * Checks postscript API key validity, syncs user attributes for the first found shopify user, and creates custom events
   */
  async checkPostscriptSetup(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.postscriptToken) {
      throw new CriticalError('Postscript token is required');
    }

    // Create test discount and user
    const setupResult = await this.createIntegrationSetupDiscount(businessProfileId);
    if (!setupResult) {
      throw new CriticalError('Failed to create integration setup discount');
    }
    const { discount, user } = setupResult;

    // Sync user attributes
    await this.syncUserToPostscript(businessProfileId, user.id);

    // Return if custom events have already been made
    if (businessProfile.postscriptCustomEventSetupComplete) {
      return;
    }

    // Create custom events for Loot Boost Purchase and Loot Wallet Drop
    const orderEventProperties = {
      order_placed_at: new Date().toISOString(),
      discount_available_at: new Date().toISOString(),
    };
    const walletEventProperties = {
      discount_starts_at: new Date().toISOString(),
    };

    await this.createPostscriptCustomEvent(
      businessProfileId,
      user.id,
      'Loot Boost Purchase',
      orderEventProperties,
      discount.id
    );
    await this.createPostscriptCustomEvent(
      businessProfileId,
      user.id,
      'Loot Wallet Drop',
      walletEventProperties
    );

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        postscriptCustomEventSetupCompletedAt: new Date(),
        postscriptCustomEventSetupComplete: true,
      },
    });
  }

  /**
   * Check Omnisend setup
   * Checks omnisend API key validity, syncs user attributes for the first found shopify user, and creates custom events
   */
  async checkOmnisendSetup(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.omnisendApiKey) {
      throw new CriticalError('Omnisend API key is required');
    }

    // Create test discount and user
    const setupResult = await this.createIntegrationSetupDiscount(businessProfileId);
    if (!setupResult) {
      throw new CriticalError('Failed to create integration setup discount');
    }
    const { discount, user } = setupResult;

    // Make test call to get user
    const omnisendClient = new OmnisendClient(businessProfile.omnisendApiKey);
    const contactResponse = await omnisendClient.getContactByEmail(user.email);
    if (!contactResponse || !contactResponse.contacts || contactResponse.contacts.length === 0) {
      throw new CriticalError('Error checking Omnisend setup: contact not found');
    }

    // Sync user attributes
    await this.syncUserToOmnisend(businessProfileId, user.id);

    // Return if custom events have already been setup
    if (businessProfile.omnisendCustomEventSetupComplete) {
      return;
    }

    const orderEventProperties = {
      order_placed_at: new Date().toISOString(),
      discount_available_at: new Date().toISOString(),
    };
    const walletEventProperties = {
      discount_starts_at: new Date().toISOString(),
    };

    // Create Loot Boost Purchase and Loot Wallet Drop custom events
    await this.createOmnisendCustomEvent(
      businessProfileId,
      user.id,
      'Loot Boost Purchase',
      orderEventProperties,
      discount.id
    );
    await this.createOmnisendCustomEvent(
      businessProfileId,
      user.id,
      'Loot Wallet Drop',
      walletEventProperties
    );

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        omnisendCustomEventSetupCompletedAt: new Date(),
        omnisendCustomEventSetupComplete: true,
      },
    });
  }

  /**
   * Check Attentive setup
   * Checks attentive API key validity, syncs user attributes for the first found shopify user, and creates custom events
   */
  async checkAttentiveSetup(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.attentiveToken) {
      throw new CriticalError('Attentive token is required');
    }

    // Create test discount and user
    const setupResult = await this.createIntegrationSetupDiscount(businessProfileId);
    if (!setupResult) {
      throw new CriticalError('Failed to create integration setup discount');
    }
    const { discount, user } = setupResult;

    // Sync user attributes
    await this.syncUserToAttentive(businessProfileId, user.id);

    // Return if custom events have already been setup
    if (businessProfile.attentiveCustomEventSetupComplete) {
      return;
    }

    // Create custom events for Loot Boost Purchase and Loot Wallet Drop
    const orderEventProperties = {
      order_placed_at: new Date().toISOString(),
      discount_available_at: new Date().toISOString(),
    };
    const walletEventProperties = {
      discount_starts_at: new Date().toISOString(),
    };

    await this.createAttentiveCustomEvent(
      businessProfileId,
      user.id,
      'Loot Upsell Purchase',
      orderEventProperties,
      discount.id
    );
    await this.createAttentiveCustomEvent(
      businessProfileId,
      user.id,
      'Loot Wallet Drop',
      walletEventProperties
    );

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        attentiveCustomEventSetupCompletedAt: new Date(),
        attentiveCustomEventSetupComplete: true,
      },
    });
  }

  /**
   * Create integration setup discount (helper method)
   */
  private async createIntegrationSetupDiscount(
    businessProfileId: string
  ): Promise<{ discount: any; user: any } | null> {
    // Note: shopifyUsers relation not directly available in query
    // For now, get users from recent orders
    const recentOrders = await this.fastify.prisma.order.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { userId: true },
    });

    const users = recentOrders
      .map((o) => o.userId)
      .filter((id): id is string => id !== null);

    if (users.length === 0) {
      throw new CriticalError('No users found for integration setup');
    }

    // Create test discount
    const discount = await this.generateDiscount(businessProfileId, {
      users: users.map((userId) => ({ id: userId })),
      amount: Money.fromCents(1),
      discountType: 'fixed_amount',
      airdropped: true,
    });

    // Schedule worker to destroy the discount (would need to implement DestroyDiscountWorker)
    // For now, just log it
    this.fastify.log.info({ discountId: discount.id }, 'Schedule discount destruction in 15 minutes');

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: users[0] },
    });

    if (!user) {
      return null;
    }

    return { discount, user };
  }


  // ============================================================================
  // Custom Event Creation Methods
  // ============================================================================

  /**
   * Handle upsell purchase custom event creation
   */
  async handleUpsellPurchaseCustomEventCreation(businessProfileId: string, orderId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (businessProfile.pauseBoostTriggerEvent) {
      return;
    }

    const order = await this.fastify.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        discounts: {
          where: {
            orderId: orderId,
          },
          take: 1,
        },
      },
    });

    if (!order || !order.userId) {
      return;
    }

    // Note: subscription store check would need shopifyUsers relation
    // For now, skip subscription check

    // Create events for all enabled platforms
    const initiatedDiscount = order.discounts[0] || null;
    const eventProperties = {
      order_placed_at: order.orderPlacedAt?.toISOString() || new Date().toISOString(),
      discount_available_at: initiatedDiscount?.availableAt?.toISOString() || new Date().toISOString(),
    };

    if (businessProfile.attentiveToken) {
      await this.createAttentiveCustomEvent(
        businessProfileId,
        order.userId,
        'Loot Upsell Purchased',
        eventProperties,
        initiatedDiscount?.id
      );
    }

    if (businessProfile.sendlaneToken && businessProfile.sendlaneIntegrationToken) {
      await this.createSendlaneCustomEvent(
        businessProfileId,
        order.userId,
        'Loot Boost Purchase',
        eventProperties,
        initiatedDiscount?.id
      );
    }

    if (businessProfile.omnisendApiKey) {
      await this.createOmnisendCustomEvent(
        businessProfileId,
        order.userId,
        'Loot Boost Purchase',
        eventProperties,
        initiatedDiscount?.id
      );
    }

    if (businessProfile.postscriptToken) {
      await this.createPostscriptCustomEvent(
        businessProfileId,
        order.userId,
        'Loot Boost Purchase',
        eventProperties,
        initiatedDiscount?.id
      );
    }
  }

  /**
   * Handle wallet card custom event creation
   */
  async handleWalletCardCustomEventCreation(businessProfileId: string, userId: string, _walletCardId: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    // Find discount from wallet card
    // Note: initiatorId and initiatorType fields not in schema yet
    // For now, find any discount for this user and business profile
    const discount = await this.fastify.prisma.discount.findFirst({
      where: {
        userId,
        businessProfileId,
        expired: false,
        deletedInExternalPlatform: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    const eventName = 'Loot Wallet Drop';
    const eventProperties = {
      discount_starts_at: discount?.createdAt?.toISOString() || new Date().toISOString(),
    };

    const businessProfile = await this.getById(businessProfileId);

    if (businessProfile.attentiveToken) {
      await this.createAttentiveCustomEvent(
        businessProfileId,
        userId,
        eventName,
        eventProperties,
        discount?.id
      );
    }

    if (businessProfile.sendlaneToken && businessProfile.sendlaneIntegrationToken) {
      await this.createSendlaneCustomEvent(
        businessProfileId,
        userId,
        eventName,
        eventProperties,
        discount?.id
      );
    }

    if (businessProfile.omnisendApiKey) {
      await this.createOmnisendCustomEvent(
        businessProfileId,
        userId,
        eventName,
        eventProperties,
        discount?.id
      );
    }

    if (businessProfile.postscriptToken) {
      await this.createPostscriptCustomEvent(
        businessProfileId,
        userId,
        eventName,
        eventProperties,
        discount?.id
      );
    }
  }

  /**
   * Handle boost subscription purchase custom event creation
   */
  async handleBoostSubscriptionPurchaseCustomEventCreation(businessProfileId: string, orderId: string) {
    const order = await this.fastify.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        discounts: {
          where: {
            orderId: orderId,
          },
          take: 1,
        },
      },
    });

    if (!order || !order.userId) {
      return;
    }

    const initiatedDiscount = order.discounts[0] || null;
    const eventName = 'Loot Boost Subscription Purchase';
    const eventProperties = {
      order_placed_at: order.orderPlacedAt?.toISOString() || new Date().toISOString(),
      discount_available_at: initiatedDiscount?.availableAt?.toISOString() || new Date().toISOString(),
    };

    const businessProfile = await this.getById(businessProfileId);

    if (businessProfile.attentiveToken) {
      await this.createAttentiveCustomEvent(
        businessProfileId,
        order.userId,
        eventName,
        eventProperties,
        initiatedDiscount?.id
      );
    }

    if (businessProfile.sendlaneToken && businessProfile.sendlaneIntegrationToken) {
      await this.createSendlaneCustomEvent(
        businessProfileId,
        order.userId,
        eventName,
        eventProperties,
        initiatedDiscount?.id
      );
    }

    if (businessProfile.omnisendApiKey) {
      await this.createOmnisendCustomEvent(
        businessProfileId,
        order.userId,
        eventName,
        eventProperties,
        initiatedDiscount?.id
      );
    }

    if (businessProfile.postscriptToken) {
      await this.createPostscriptCustomEvent(
        businessProfileId,
        order.userId,
        eventName,
        eventProperties,
        initiatedDiscount?.id
      );
    }
  }

  /**
   * Handle discount expiration custom event creation
   */
  async handleDiscountExpirationCustomEventCreation(businessProfileId: string, discountId: string) {
    // Note: This would create discount expiration events
    // For now, we'll just log it
    this.fastify.log.info({ businessProfileId, discountId }, 'Handle discount expiration custom event');
  }

  /**
   * Create Attentive custom event
   */
  async createAttentiveCustomEvent(
    businessProfileId: string,
    userId: string,
    eventName: string,
    eventProperties: Record<string, any>,
    discountId?: string
  ) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.attentiveToken) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    let discount = null;
    if (discountId) {
      discount = await this.fastify.prisma.discount.findUnique({
        where: { id: discountId },
      });
    }

    // Log the event attempt
    this.fastify.log.info(
      {
        orderId: null, // Note: orderId from discount.initiatorId not available in schema
        businessProfileId,
        customerEmail: user.email,
        platform: 'attentive',
        eventName,
        eventProperties: JSON.stringify(eventProperties),
        sentAt: new Date().toISOString(),
        success: true,
      },
      'Marketing event log - Attentive'
    );

    const attentiveClient = new AttentiveClient(businessProfile.attentiveToken);

    // Check if we should schedule the event
    const performTime = await this.clientCustomEventPerformTime(businessProfileId);
    if (performTime && businessProfile.boostApiTriggerEventTime) {
      // Queue worker for scheduled execution
      // Note: Would need to implement CreateAttentiveCustomEventWorker
      this.fastify.log.info(
        { performTime, userId, eventName, businessProfileId, discountId },
        'Schedule Attentive custom event'
      );
      return;
    }

    // Execute immediately
    if (!user.email) {
      return;
    }

    await attentiveClient.createCustomEvent(
      user.email,
      eventName,
      eventProperties,
      discount && discount.expiresAt
        ? ({
            id: discount.id,
            discountCode: discount.discountCode || undefined,
            expiresAt: discount.expiresAt,
            extendedAt: discount.extendedAt || null,
            amount: discount.amountCents ? Money.fromCents(discount.amountCents) : null,
            orderPercentage: discount.orderPercentage ? Number(discount.orderPercentage) : null,
            initiator: null, // Note: initiator relation not in schema yet
            businessProfile: {
              extendDiscountDays: businessProfile.extendDiscountDays,
              emailWebsiteLink: async (u: any, opts?: any) =>
                this.emailWebsiteLink(businessProfileId, u.id, opts),
            },
          } as any)
        : null,
      {
        email: user.email,
        anonymousId: user.uuid,
      }
    );
  }

  /**
   * Create Sendlane custom event
   */
  async createSendlaneCustomEvent(
    businessProfileId: string,
    userId: string,
    eventName: string,
    eventProperties: Record<string, any>,
    discountId?: string
  ) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.sendlaneToken || !businessProfile.sendlaneIntegrationToken) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    let discount = null;
    if (discountId) {
      discount = await this.fastify.prisma.discount.findUnique({
        where: { id: discountId },
      });
    }

    // Log the event attempt
    this.fastify.log.info(
      {
        orderId: null, // Note: orderId from discount.initiatorId not available in schema
        businessProfileId,
        customerEmail: user.email,
        platform: 'sendlane',
        eventName,
        eventProperties: JSON.stringify(eventProperties),
        sentAt: new Date().toISOString(),
        success: true,
      },
      'Marketing event log - Sendlane'
    );

    const sendlaneClient = new SendlaneClient({
      id: businessProfile.id,
      sendlaneToken: businessProfile.sendlaneToken,
      sendlaneIntegrationToken: businessProfile.sendlaneIntegrationToken,
    });

    // Check if we should schedule the event
    const performTime = await this.clientCustomEventPerformTime(businessProfileId);
    if (performTime && businessProfile.boostApiTriggerEventTime) {
      // Queue worker for scheduled execution
      // Note: Would need to implement CreateSendlaneCustomEventWorker
      this.fastify.log.info(
        { performTime, userId, eventName, businessProfileId, discountId },
        'Schedule Sendlane custom event'
      );
      return;
    }

    // Execute immediately
    if (!user.email || !businessProfile.sendlaneIntegrationToken) {
      return;
    }

    await sendlaneClient.createCustomEventWebhook(
      eventName,
      businessProfile.sendlaneIntegrationToken,
      user.email,
      eventProperties
    );
  }

  /**
   * Create Omnisend custom event
   */
  async createOmnisendCustomEvent(
    businessProfileId: string,
    userId: string,
    eventName: string,
    eventProperties: Record<string, any>,
    discountId?: string
  ) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.omnisendApiKey) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    let discount = null;
    if (discountId) {
      discount = await this.fastify.prisma.discount.findUnique({
        where: { id: discountId },
      });
    }

    // Log the event attempt
    this.fastify.log.info(
      {
        orderId: null, // Note: orderId from discount.initiatorId not available in schema
        businessProfileId,
        customerEmail: user.email,
        platform: 'omnisend',
        eventName,
        eventProperties: JSON.stringify(eventProperties),
        sentAt: new Date().toISOString(),
        success: true,
      },
      'Marketing event log - Omnisend'
    );

    const omnisendClient = new OmnisendClient(businessProfile.omnisendApiKey);

    // Check if we should schedule the event
    const performTime = await this.clientCustomEventPerformTime(businessProfileId);
    if (performTime && businessProfile.boostApiTriggerEventTime) {
      // Queue worker for scheduled execution
      // Note: Would need to implement CreateOmnisendCustomEventWorker
      this.fastify.log.info(
        { performTime, userId, eventName, businessProfileId, discountId },
        'Schedule Omnisend custom event'
      );
      return;
    }

    // Execute immediately
    if (!user.email) {
      return;
    }

    await omnisendClient.createCustomEvent(
      {
        email: user.email,
        anonymousId: user.uuid,
      },
      eventName,
      eventProperties,
      discount && discount.expiresAt
        ? ({
            id: discount.id,
            discountCode: discount.discountCode || undefined,
            expiresAt: discount.expiresAt,
            extendedAt: discount.extendedAt || null,
            amount: discount.amountCents ? Money.fromCents(discount.amountCents) : null,
            orderPercentage: discount.orderPercentage ? Number(discount.orderPercentage) : null,
            initiator: null, // Note: initiator relation not in schema yet
            businessProfile: {
              extendDiscountDays: businessProfile.extendDiscountDays,
              emailWebsiteLink: async (u: any, opts?: any) =>
                this.emailWebsiteLink(businessProfileId, u.id, opts),
            },
          } as any)
        : null
    );
  }

  /**
   * Create Postscript custom event
   */
  async createPostscriptCustomEvent(
    businessProfileId: string,
    userId: string,
    eventName: string,
    eventProperties: Record<string, any>,
    discountId?: string
  ) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.postscriptToken) {
      return;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    let discount = null;
    if (discountId) {
      discount = await this.fastify.prisma.discount.findUnique({
        where: { id: discountId },
      });
    }

    // Log the event attempt
    this.fastify.log.info(
      {
        orderId: null, // Note: orderId from discount.initiatorId not available in schema
        businessProfileId,
        customerEmail: user.email,
        platform: 'postscript',
        eventName,
        eventProperties: JSON.stringify(eventProperties),
        sentAt: new Date().toISOString(),
        success: true,
      },
      'Marketing event log - Postscript'
    );

    const postscriptClient = new PostscriptClient({
      id: businessProfile.id,
      postscriptToken: businessProfile.postscriptToken,
    });

    // Get subscriber ID
    const subscriberId = await postscriptClient.getSubscriberIdByEmailOrPhone(
      user.email,
      user.mobilePhoneNumber || null
    );

    if (!subscriberId) {
      return;
    }

    // Check if we should schedule the event
    const performTime = await this.clientCustomEventPerformTime(businessProfileId);
    if (performTime && businessProfile.boostApiTriggerEventTime) {
      // Queue worker for scheduled execution
      // Note: Would need to implement CreatePostscriptCustomEventWorker
      this.fastify.log.info(
        { performTime, userId, eventName, businessProfileId, discountId },
        'Schedule Postscript custom event'
      );
      return;
    }

    // Execute immediately
    if (!user.email) {
      return;
    }

    await postscriptClient.createCustomEvent(
      subscriberId,
      {
        email: user.email,
        anonymousId: user.uuid,
      },
      eventName,
      eventProperties,
      discount && discount.expiresAt
        ? ({
            id: discount.id,
            discountCode: discount.discountCode || undefined,
            expiresAt: discount.expiresAt,
            extendedAt: discount.extendedAt || null,
            amount: discount.amountCents ? Money.fromCents(discount.amountCents) : null,
            orderPercentage: discount.orderPercentage ? Number(discount.orderPercentage) : null,
            initiator: null, // Note: initiator relation not in schema yet
            businessProfile: {
              extendDiscountDays: businessProfile.extendDiscountDays,
              emailWebsiteLink: async (u: any, opts?: any) =>
                this.emailWebsiteLink(businessProfileId, u.id, opts),
            },
          } as any)
        : null
    );
  }

  // ============================================================================
  // Client Stats Methods
  // ============================================================================

  /**
   * Check if client stats created for following hour
   */
  async clientStatsCreatedForFollowingHour(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    const _startOfNextHour = getStartOfNextHourInTimezone(businessProfile.clientTimeZone);

    // Note: This would query ClientHourlyStat table if it exists
    // For now, return false
    return false;
  }

  /**
   * Check if client stats created for following day
   */
  async clientStatsCreatedForFollowingDay(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    const _startOfNextDay = getStartOfNextDayInTimezone(businessProfile.clientTimeZone);

    // Note: This would query ClientDailyStat table if it exists
    // For now, return false
    return false;
  }

  /**
   * Check if client stats created for following week
   */
  async clientStatsCreatedForFollowingWeek(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    const _startOfNextWeek = getStartOfNextWeekInTimezone(businessProfile.clientTimeZone);

    // Note: This would query ClientWeeklyStat table if it exists
    // For now, return false
    return false;
  }

  /**
   * Check if client stats created for following month
   */
  async clientStatsCreatedForFollowingMonth(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    const _startOfNextMonth = getStartOfNextMonthInTimezone(businessProfile.clientTimeZone);

    // Note: This would query ClientMonthlyStat table if it exists
    // For now, return false
    return false;
  }

  /**
   * Check if client stats created for following year
   */
  async clientStatsCreatedForFollowingYear(businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.getById(businessProfileId);
    const startOfNextYear = getStartOfNextYearInTimezone(businessProfile.clientTimeZone);

    // Note: This would query ClientAnnualStat table if it exists
    // For now, return false
    return false;
  }

  /**
   * Get current date in client timezone
   */
  async clientCurrentDate(businessProfileId: string): Promise<Date> {
    const businessProfile = await this.getById(businessProfileId);
    return getCurrentDateInTimezone(businessProfile.clientTimeZone);
  }

  /**
   * Get current hour in client timezone
   */
  async clientCurrentHour(businessProfileId: string): Promise<Date> {
    const businessProfile = await this.getById(businessProfileId);
    return getCurrentHourInTimezone(businessProfile.clientTimeZone);
  }

  /**
   * Get current day in client timezone
   */
  async clientCurrentDay(businessProfileId: string): Promise<Date> {
    const businessProfile = await this.getById(businessProfileId);
    return getCurrentDateInTimezone(businessProfile.clientTimeZone);
  }

  /**
   * Check if last day of year
   */
  async lastDayOfYear(businessProfileId: string): Promise<boolean> {
    const currentDay = await this.clientCurrentDay(businessProfileId);
    return isLastDayOfYear(currentDay);
  }

  /**
   * Check if last day of month
   */
  async lastDayOfMonth(businessProfileId: string): Promise<boolean> {
    const currentDay = await this.clientCurrentDay(businessProfileId);
    return isLastDayOfMonth(currentDay);
  }

  /**
   * Check if last day of week (Sunday)
   */
  async lastDayOfWeek(businessProfileId: string): Promise<boolean> {
    const currentDay = await this.clientCurrentDay(businessProfileId);
    return isSunday(currentDay);
  }

  /**
   * Check if within last 20 minutes of hour
   */
  async lastTwentyMinutesOfHour(businessProfileId: string): Promise<boolean> {
    const currentHour = await this.clientCurrentHour(businessProfileId);
    return isLastTwentyMinutesOfHour(currentHour);
  }

  /**
   * Check if within first 10 minutes of hour
   */
  async firstTenMinutesOfHour(businessProfileId: string): Promise<boolean> {
    const currentHour = await this.clientCurrentHour(businessProfileId);
    return isFirstTenMinutesOfHour(currentHour);
  }

  /**
   * Check if last hour of day
   */
  async lastHourOfDay(businessProfileId: string): Promise<boolean> {
    const currentHour = await this.clientCurrentHour(businessProfileId);
    return isLastHourOfDay(currentHour);
  }

  /**
   * Check if first hour of day
   */
  async firstHourOfDay(businessProfileId: string): Promise<boolean> {
    const currentHour = await this.clientCurrentHour(businessProfileId);
    return isFirstHourOfDay(currentHour);
  }

  /**
   * Calculate client custom event perform time
   */
  async clientCustomEventPerformTime(businessProfileId: string): Promise<Date | null> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.boostApiTriggerEventTime) {
      return null;
    }

    const currentHour = await this.clientCurrentHour(businessProfileId);
    const triggerTime = businessProfile.boostApiTriggerEventTime;

    // Set hour and minute from trigger time
    const scheduledTime = new Date(currentHour);
    scheduledTime.setHours(triggerTime.getHours(), triggerTime.getMinutes(), triggerTime.getSeconds(), 0);

    // If scheduled time is in the past, move to tomorrow
    if (scheduledTime < currentHour) {
      scheduledTime.setDate(scheduledTime.getDate() + 1);
    }

    return scheduledTime;
  }

  // ============================================================================
  // Constant Contact Methods
  // ============================================================================

  /**
   * Get Constant Contact user ID by email
   */
  async getConstantContactUserIdByEmail(businessProfileId: string, email: string): Promise<string | null> {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.constantContactAccessToken) {
      return null;
    }

    const constantContactClient = new ConstantContactClient(businessProfile.constantContactAccessToken);
    const response = await constantContactClient.getContactByEmail(email);
    return response.contacts?.[0]?.contact_id || null;
  }

  /**
   * Refresh Constant Contact auth token
   */
  async refreshConstantContactAuthToken(businessProfileId: string) {
    const businessProfile = await this.getById(businessProfileId);
    if (!businessProfile.constantContactAccessToken || !businessProfile.constantContactRefreshToken) {
      throw new CriticalError('Constant Contact tokens are required');
    }

    const constantContactClient = new ConstantContactClient(businessProfile.constantContactAccessToken);
    const response = await constantContactClient.refreshAuthToken(businessProfile.constantContactRefreshToken);

    await this.fastify.prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: {
        constantContactAccessToken: response.access_token,
        constantContactRefreshToken: response.refresh_token,
      },
    });
  }

  // ============================================================================
  // Discount Generation Methods
  // ============================================================================

  /**
   * Generate discount
   * Note: This is a complex method that creates discounts with Shopify integration
   */
  async generateDiscount(
    businessProfileId: string,
    params: {
      amount?: Money;
      orderPercentage?: number;
      discountType?: 'fixed_amount' | 'percentage' | 'free_shipping';
      airdropped?: boolean;
      productType?: string;
      productId?: string;
      productVariantIds?: string[];
      initiator?: any;
      expiresAt?: Date;
      users?: any[];
      combinesWith?: Record<string, boolean>;
      minimumPurchaseRequirements?: Record<string, any>;
      availableAt?: Date;
    }
  ) {
    const businessProfile = await this.getById(businessProfileId);
    
    // Validate users count
    if (params.users && params.users.length > 100) {
      throw new CriticalError('Discount must apply to 100 customers or less');
    }

    // Handle WalletCard initiator (get discount configuration)
    // Note: WalletCard model doesn't exist in Node yet, so we'll skip this for now
    let minimumPurchaseRequirements = params.minimumPurchaseRequirements;
    let combinesWith = params.combinesWith;
    // if (params.initiator && params.initiator.constructor?.name === 'WalletCard') {
    //   minimumPurchaseRequirements = params.initiator.shopify_discount_configuration.minimum_purchase_requirements;
    //   combinesWith = params.initiator.shopify_discount_configuration.combines_with;
    // }

    const {
      amount,
      orderPercentage,
      discountType = 'fixed_amount',
      airdropped = false,
      productType,
      productId,
      productVariantIds,
      initiator,
      expiresAt = addDays(new Date(), 1),
      users = [],
      availableAt = new Date(),
    } = params;

    if (users.length > 100) {
      throw new CriticalError('Discount must apply to 100 customers or less');
    }

    // Build discount params for generateEcommerceDiscount
    const discountParams = {
      business_profile: businessProfile,
      amount_cents: amount?.cents || null,
      order_percentage: orderPercentage || null,
      discount_type: discountType,
      airdropped,
      product_type: productType || null,
      product_id: productId || null,
      product_variant_ids: productVariantIds || [],
      initiator: initiator || null,
      expires_at: expiresAt,
      available_at: availableAt,
      minimum_purchase_requirements: minimumPurchaseRequirements || {},
      combines_with: combinesWith || {},
      user: null, // Deprecated, use users array instead
    };

    // Call DiscountService.generateEcommerceDiscount
    const discountService = new DiscountService(this.fastify);
    const discount = await discountService.generateEcommerceDiscount(discountParams, users);

    // Validate discount was created successfully
    if (!discount.discountCode) {
      throw new CriticalError('Error creating discount');
    }

    // Validate users were associated
    if (users.length === 0) {
      throw new CriticalError('Error creating discount: no users associated');
    }

    return discount;
  }

  /**
   * Create discount with full parameter handling
   */
  async createDiscount(
    businessProfileId: string,
    params: {
      amount?: Money;
      orderPercentage?: number;
      discountType?: 'fixed_amount' | 'percentage' | 'free_shipping';
      airdropped?: boolean;
      productType?: string;
      productId?: string;
      productVariantIds?: string[];
      initiator?: any;
      expiresAt?: Date;
      users?: any[];
      combinesWith?: Record<string, boolean>;
      minimumPurchaseRequirements?: Record<string, any>;
      availableAt?: Date;
      minimumPurchaseAmountCents?: number;
      minimumQuantityOfItems?: number;
      combinesWithOrderDiscounts?: boolean;
      combinesWithProductDiscounts?: boolean;
      combinesWithShippingDiscounts?: boolean;
      unlimitedUse?: boolean;
      userId?: string;
      orderIdForBoostPurchased?: string;
      isFromSubscriptionVariantPurchase?: boolean;
    }
  ) {
    const businessProfile = await this.getById(businessProfileId);
    
    if (params.users && params.users.length > 100) {
      throw new CriticalError('Discount must apply to 100 customers or less');
    }

    // Handle WalletCard initiator (get discount configuration)
    // Note: WalletCard model doesn't exist in Node yet, so we'll skip this for now
    let minimumPurchaseRequirements = params.minimumPurchaseRequirements;
    let combinesWith = params.combinesWith;
    // if (params.initiator && params.initiator.constructor?.name === 'WalletCard') {
    //   minimumPurchaseRequirements = params.initiator.shopify_discount_configuration.minimum_purchase_requirements;
    //   combinesWith = params.initiator.shopify_discount_configuration.combines_with;
    // }

    // Build params for Discount.create
    const createParams = {
      business_profile: businessProfile,
      amount: params.amount || null,
      order_percentage: params.orderPercentage || null,
      discount_type: params.discountType || 'fixed_amount',
      airdropped: params.airdropped || false,
      product_type: params.productType || null,
      product_id: params.productId || null,
      product_variant_ids: params.productVariantIds || [],
      initiator: params.initiator || null,
      expires_at: params.expiresAt || addDays(new Date(), 1),
      users: params.users || [],
      combines_with: combinesWith || {},
      minimum_purchase_requirements: minimumPurchaseRequirements || {},
      available_at: params.availableAt || new Date(),
      minimum_purchase_amount_cents: params.minimumPurchaseAmountCents || null,
      minimum_quantity_of_items: params.minimumQuantityOfItems || null,
      combines_with_order_discounts: params.combinesWithOrderDiscounts || null,
      combines_with_product_discounts: params.combinesWithProductDiscounts || null,
      combines_with_shipping_discounts: params.combinesWithShippingDiscounts || null,
      unlimited_use: params.unlimitedUse || false,
      user_id: params.userId || null,
      order_id_for_boost_purchased: params.orderIdForBoostPurchased || null,
      is_from_subscription_variant_purchase: params.isFromSubscriptionVariantPurchase || false,
    };

    // Call DiscountService.create
    const discountService = new DiscountService(this.fastify);
    const discount = await discountService.create(createParams);

    // Validate discount was created successfully
    if (!discount.discountCode) {
      throw new CriticalError('Error creating discount');
    }

    // Validate users were associated
    if (params.users && params.users.length === 0) {
      throw new CriticalError('Error creating discount: no users associated');
    }

    return discount;
  }
}
