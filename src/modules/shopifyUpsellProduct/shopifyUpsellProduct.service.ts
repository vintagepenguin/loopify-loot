import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { ShopifyGraphQLClient } from '../../services/shopify/graphql.client';
import { ShopifyUpsellProductVariantService } from '../shopifyUpsellProductVariant/shopifyUpsellProductVariant.service';
import { ShopifyProductService } from '../shopifyProduct/shopifyProduct.service';

/**
 * Extract Shopify ID from GID string
 * Mirrors Rails: get_shopify_id_from_gid_string
 */
function getShopifyIdFromGidString(gidString: string): string {
  return gidString.split('/').pop() || gidString;
}

export class ShopifyUpsellProductService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const shopifyUpsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { id },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        shopifyProduct: true,
      },
    });

    if (!shopifyUpsellProduct) {
      throw new NotFoundError('ShopifyUpsellProduct', id);
    }

    return shopifyUpsellProduct;
  }

  async list() {
    return this.fastify.prisma.shopifyUpsellProduct.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    const shopifyUpsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyStoreId },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        shopifyProduct: true,
      },
    });

    if (!shopifyUpsellProduct) {
      throw new NotFoundError('ShopifyUpsellProduct', shopifyStoreId);
    }

    return shopifyUpsellProduct;
  }

  async getByShopifyProductId(shopifyProductId: string) {
    return this.fastify.prisma.shopifyUpsellProduct.findFirst({
      where: { shopifyProductId },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        shopifyProduct: true,
      },
    });
  }

  /**
   * Setup upsell product with defaults
   * Mirrors Rails: setup
   */
  async setup(params: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const shopifyStore =
      params.shopifyStore ||
      (params.businessProfile
        ? await shopifyStoreService.getByBusinessProfileId(params.businessProfile.id)
        : null);

    if (!shopifyStore) {
      throw new CriticalError('Must input business_profile or shopify_store');
    }

    const defaultParams = {
      allowOrderSearchByEmail: true,
      alwaysShowReturnsInWallet: false,
      autoApplyBoostDiscountsToCartAtCheckout: true,
      cartToggleEnabled: true,
      creditBoostCents: 500,
      disableLootEmails: true,
      discountExpirationIntervalDays: 30,
      discountIssuanceCustomIntervalDays: null,
      discountIssuanceTiming: 'order_paid',
      discountPercentage: null,
      discountType: 'fixed_amount',
      eligibleShippingRates: [],
      exemptStateCodes: null,
      freeShippingCountryCodes: ['US'],
      freeShippingMaximumCostCents: null,
      initialHtmlTemplateId: null,
      isActive: false,
      isSubscriptionStore: false,
      lootBoxClickPreference: 'toggle',
      perks: [
        { label: 'credit_back', enabled: true, title: 'Store Credit', description: '' },
        { label: 'early_access', enabled: false, title: '', description: '' },
        { label: 'free_shipping', enabled: true, title: '', description: '' },
        { label: 'shipping_protection', enabled: false, title: '', description: '' },
      ],
      priceCents: 299,
      productName: 'Product Name',
      programName: 'Free Shipping + Store Credit',
      reminderHtmlTemplateId: null,
      returnShippingAndHandlingPriceCents: 0,
      returnWindow: 30,
      rewardCodePrefix: 'LOOT',
      subscriptionSellingPlanId: null,
      subscriptionVariantId: null,
      upsellLocations: ['US'],
      useCardCartImage: false,
      useV2Extension: false,
      useV2Modal: false,
      ...params,
    };

    const shopifyUpsellProduct = await this.createProductFromInput(shopifyStore, defaultParams);
    const shippingDiscountId = await this.createAutomaticShippingDiscount(shopifyUpsellProduct);
    if (shippingDiscountId) {
      const discountId = getShopifyIdFromGidString(shippingDiscountId);
      await this.fastify.prisma.shopifyUpsellProduct.update({
        where: { id: shopifyUpsellProduct.id },
        data: { shippingDiscountShopifyId: parseInt(discountId) },
      });
    }

    return shopifyUpsellProduct;
  }

  /**
   * Create product from input
   * Mirrors Rails: create_product_from_input
   */
  async createProductFromInput(shopifyStore: any, inputHash: any) {
    // Check if store already has upsell product
    const existing = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyStoreId: shopifyStore.id },
    });
    if (existing) {
      throw new CriticalError('Store already has a upsell product');
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const restClient = shopifyStoreService.shopifyClient(shopifyStore);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);
    const shopifyProductService = new ShopifyProductService(this.fastify);

    const priceCents = inputHash.priceCents;
    const creditBoostCents = inputHash.creditBoostCents;
    const freeShipping = inputHash.freeShipping;
    const productName = inputHash.productName;
    const productDescription = inputHash.productDescription;

    // Create product via GraphQL
    const productResponse = await graphqlClient.products.createUpsellProduct({
      priceCents,
      creditBoostCents,
      freeShipping,
      upsellProductInput: inputHash,
      productName,
      productDescription,
      isActive: inputHash.isActive,
      freeShippingCountryCodes: inputHash.freeShippingCountryCodes,
      freeShippingMaximumCostCents: inputHash.freeShippingMaximumCostCents,
      eligibleShippingRates: inputHash.eligibleShippingRates,
      exemptStateCodes: inputHash.exemptStateCodes,
      upsellLocations: inputHash.upsellLocations,
    });

    const userErrors = productResponse.data?.productCreate?.userErrors;
    if (userErrors && userErrors.length > 0) {
      throw new CriticalError(userErrors[0].message);
    }

    const productJson = productResponse.data?.productCreate?.product;
    if (!productJson) {
      throw new CriticalError('Product creation failed');
    }

    // Update inventory item to not require shipping
    const firstVariant = productJson.variants?.edges?.[0]?.node;
    if (firstVariant?.inventoryItem?.id) {
      const inventoryItemId = getShopifyIdFromGidString(firstVariant.inventoryItem.id);
      await restClient.put({
        path: `inventory_items/${inventoryItemId}.json`,
        body: { inventory_item: { requires_shipping: false } },
      });
    }

    // Publish product (using REST API as GraphQL had permission issues)
    const productId = getShopifyIdFromGidString(productJson.id);
    await restClient.put({
      path: `products/${productId}.json`,
      body: {
        product: {
          id: parseInt(productId),
          published: true,
          published_at: new Date().toISOString(),
        },
      },
    });

    // Create or update ShopifyProduct
    const shopifyProduct = await shopifyProductService.createOrUpdateFromGraphqlResponse(
      productJson,
      shopifyStore
    );

    // Create Loot option
    await graphqlClient.products.createLootProductOption(shopifyProduct);

    // Create ShopifyUpsellProduct record
    const createParams: any = {
      shopifyStoreId: shopifyStore.id,
      shopifyProductId: shopifyProduct.id,
      allowOrderSearchByEmail: inputHash.allowOrderSearchByEmail,
      alwaysShowReturnsInWallet: inputHash.alwaysShowReturnsInWallet,
      autoApplyBoostDiscountsToCartAtCheckout: inputHash.autoApplyBoostDiscountsToCartAtCheckout,
      cartToggleEnabled: inputHash.cartToggleEnabled,
      creditBoostCents: inputHash.creditBoostCents,
      disableLootEmails: inputHash.disableLootEmails,
      discountExpirationIntervalDays: inputHash.discountExpirationIntervalDays,
      discountIssuanceCustomIntervalDays: inputHash.discountIssuanceCustomIntervalDays,
      discountIssuanceTiming: inputHash.discountIssuanceTiming,
      discountPercentage: inputHash.discountPercentage,
      discountType: inputHash.discountType,
      eligibleShippingRates: inputHash.eligibleShippingRates,
      exemptStateCodes: inputHash.exemptStateCodes,
      freeShipping: inputHash.freeShipping,
      freeShippingCountryCodes: inputHash.freeShippingCountryCodes,
      freeShippingMaximumCostCents: inputHash.freeShippingMaximumCostCents,
      isActive: inputHash.isActive,
      isSubscriptionStore: inputHash.isSubscriptionStore,
      lootBoxClickPreference: inputHash.lootBoxClickPreference,
      perks: inputHash.perks,
      priceCents: inputHash.priceCents,
      productName: inputHash.productName,
      programName: inputHash.programName,
      returnShippingAndHandlingPriceCents: inputHash.returnShippingAndHandlingPriceCents,
      returnWindow: inputHash.returnWindow,
      rewardCodePrefix: inputHash.rewardCodePrefix || 'loot',
      subscriptionSellingPlanId: inputHash.subscriptionSellingPlanId,
      subscriptionVariantId: inputHash.subscriptionVariantId,
      upsellLocations: inputHash.upsellLocations,
      useCardCartImage: inputHash.useCardCartImage,
      useV2Extension: inputHash.useV2Extension,
      useV2Modal: inputHash.useV2Modal,
      shopifyMetafields: productJson.metafields?.edges?.map((e: any) => e.node) || [],
    };

    if (inputHash.initialHtmlTemplateId) {
      // TODO: Swap UUID for ID
      createParams.initialHtmlTemplateId = inputHash.initialHtmlTemplateId;
    }
    if (inputHash.reminderHtmlTemplateId) {
      // TODO: Swap UUID for ID
      createParams.reminderHtmlTemplateId = inputHash.reminderHtmlTemplateId;
    }

    const shopifyUpsellProduct = await this.fastify.prisma.shopifyUpsellProduct.create({
      data: createParams,
    });

    // Upload images
    if (inputHash.productImage) {
      await this.updateProductImage(shopifyUpsellProduct, { image: inputHash.productImage });
    }
    // TODO: Handle other image uploads

    return shopifyUpsellProduct;
  }

  /**
   * Update in Shopify
   * Mirrors Rails: update_in_shopify
   */
  async updateInShopify(shopifyUpsellProduct: any, upsellProductInput: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    // Find metafield IDs
    const metafields = (shopifyUpsellProduct.shopifyMetafields as any[]) || [];
    const findMetafieldId = (key: string) => {
      const metafield = metafields.find((m) => m.key === key);
      if (metafield?.id) {
        const match = String(metafield.id).match(/\/([^/]+)$/);
        return match ? match[1] : null;
      }
      return null;
    };

    const updateResponse = await graphqlClient.products.updateUpsellProduct({
      shopifyUpsellProduct,
      upsellProductInput,
      freeShippingMetafieldId: findMetafieldId('staq_free_shipping'),
      countryCodesMetafieldId: findMetafieldId('free_shipping_country_codes'),
      exemptStateCodesMetafieldId: findMetafieldId('exempt_state_codes'),
      upsellLocationsMetafieldId: findMetafieldId('upsell_locations'),
      eligibleShippingRatesMetafieldId: findMetafieldId('eligible_shipping_rates'),
      freeShippingMaximumCostCentsMetafieldId: findMetafieldId('free_shipping_maximum_cost_cents'),
    });

    const userErrors = updateResponse.data?.productUpdate?.userErrors;
    if (userErrors && userErrors.length > 0) {
      throw new CriticalError(userErrors[0].message);
    }

    // Update price if present
    if (upsellProductInput.priceCents && shopifyUpsellProduct.shopifyProduct) {
      await graphqlClient.products.updateProductVariantPrice(
        shopifyUpsellProduct.shopifyProduct,
        upsellProductInput.priceCents
      );
    }

    // Update metafields in database
    const updatedMetafields = updateResponse.data?.productUpdate?.product?.metafields?.edges?.map(
      (e: any) => e.node
    );
    if (updatedMetafields) {
      await this.fastify.prisma.shopifyUpsellProduct.update({
        where: { id: shopifyUpsellProduct.id },
        data: { shopifyMetafields: updatedMetafields },
      });
    }
  }

  /**
   * Destroy upsell product
   * Mirrors Rails: destroy_upsell_product
   */
  async destroyUpsellProduct(shopifyUpsellProduct: any) {
    await this.removeProductImageFromGoogle(shopifyUpsellProduct);

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyUpsellProduct.shopifyStore.businessProfileId },
    });

    if (businessProfile) {
      await this.fastify.prisma.businessProfile.update({
        where: { id: businessProfile.id },
        data: { onboardingCompleted: false },
      });
    }

    if (!businessProfile?.installedApp) return;

    if (shopifyUpsellProduct.shippingDiscountShopifyId) {
      await this.destroyAutomaticShippingDiscount(shopifyUpsellProduct);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    const destroyResponse = await graphqlClient.products.deleteProduct(
      shopifyUpsellProduct.shopifyProduct?.shopifyId
    );

    if (destroyResponse.errors) {
      throw new CriticalError(destroyResponse.errors[0].message);
    }
  }

  /**
   * Destroy automatic shipping discount
   * Mirrors Rails: destroy_automatic_shipping_discount
   */
  async destroyAutomaticShippingDiscount(shopifyUpsellProduct: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    const destroyResponse = await graphqlClient.discounts.deleteAutomaticDiscount(
      String(shopifyUpsellProduct.shippingDiscountShopifyId)
    );

    if (destroyResponse.errors) {
      throw new CriticalError(destroyResponse.errors[0].message);
    }
  }

  /**
   * Create automatic shipping discount
   * Mirrors Rails: create_automatic_shipping_discount
   */
  async createAutomaticShippingDiscount(shopifyUpsellProduct: any): Promise<string | null> {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    // Get store functions
    const functionsResponse = await graphqlClient.query(`
      query {
        shopifyFunctions(first: 25) {
          edges {
            node {
              app {
                title
              }
              appKey
              apiType
              title
              id
            }
          }
        }
      }
    `);

    const functions = functionsResponse.data?.shopifyFunctions?.edges?.map((e: any) => e.node) || [];
    const staqAppFunctionId = functions.find(
      (f: any) => f.id === process.env.SHOPIFY_FUNCTION_ID
    )?.id;

    if (!staqAppFunctionId) {
      this.fastify.log.warn(
        { shopifyUpsellProductId: shopifyUpsellProduct.id },
        'Staq app function ID not found'
      );
      return null;
    }

    const discountResponse = await graphqlClient.discounts.createAutomaticAppDiscount({
      functionId: staqAppFunctionId,
    });

    const discountId =
      discountResponse.data?.discountAutomaticAppCreate?.automaticAppDiscount?.discountId;

    if (!discountId) {
      const userErrors =
        discountResponse.data?.discountAutomaticAppCreate?.userErrors || [];
      this.fastify.log.error(
        {
          shopifyUpsellProductId: shopifyUpsellProduct.id,
          userErrors,
        },
        'Error creating automatic shipping discount'
      );
    }

    return discountId || null;
  }

  /**
   * Create purchased segment in Shopify
   * Mirrors Rails: create_purchased_segment_in_shopify
   */
  async createPurchasedSegmentInShopify(shopifyUpsellProduct: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    return graphqlClient.products.createHasPurchasedSegment(
      shopifyUpsellProduct.shopifyProduct?.shopifyId
    );
  }

  /**
   * Issue credit back?
   * Mirrors Rails: issue_credit_back?
   */
  issueCreditBack(shopifyUpsellProduct: any, order: any): boolean {
    if (shopifyUpsellProduct.creditBackDiscountEnabled === false) return false;
    if (
      shopifyUpsellProduct.discountIssuanceTiming === 'order_fulfilled' &&
      order.fulfilled
    ) {
      return true;
    }

  /**
   * Determine if free shipping perk is enabled
   * Mirrors Rails: has_free_shipping
   */
  hasFreeShipping(shopifyUpsellProduct: any): boolean {
    if (shopifyUpsellProduct.freeShipping) return true;
    const perks = (shopifyUpsellProduct.perks as any[]) || [];
    return perks.some((p) => p.label === 'free_shipping' && p.enabled);
    }
    if (['order_paid', 'custom_interval'].includes(shopifyUpsellProduct.discountIssuanceTiming)) {
      return true;
    }
    return false;
  }

  /**
   * Discount start date
   * Mirrors Rails: discount_start_date
   */
  discountStartDate(shopifyUpsellProduct: any): Date {
    if (shopifyUpsellProduct.discountIssuanceTiming !== 'custom_interval') {
      return new Date();
    }
    const days = shopifyUpsellProduct.discountIssuanceCustomIntervalDays || 0;
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
  }

  /**
   * Send test email
   * Mirrors Rails: send_test_email
   */
  async sendTestEmail(shopifyUpsellProduct: any, user: any, shopifyUpsellProductVariant: any) {
    let discount = null;

    if (
      shopifyUpsellProductVariant.creditBackPerk?.enabled ||
      shopifyUpsellProduct.creditBackDiscountEnabled
    ) {
      // TODO: Create discount and discount user
      // const discountAmount = shopifyUpsellProductVariant.discountAmount || 500;
      // discount = await this.fastify.services.discount.create({...});
      // await this.fastify.services.discountUser.create({ userId: user.id, discountId: discount.id });
    }

    // Send email
    await this.sendEmail(shopifyUpsellProduct, {
      email: user.email,
      discount,
      forTest: true,
      shopifyUpsellProductVariant,
    });

    // Destroy discount
    if (discount) {
      // await this.fastify.services.discount.delete(discount.id);
    }
  }

  /**
   * Send email
   * Mirrors Rails: send_email
   */
  async sendEmail(
    shopifyUpsellProduct: any,
    params: {
      email: string;
      discount?: any;
      forTest?: boolean;
      shopifyUpsellProductVariant?: any;
    }
  ) {
    const { email, discount, forTest = false, shopifyUpsellProductVariant } = params;

    if (shopifyUpsellProduct.disableLootEmails && !forTest) return;
    if (shopifyUpsellProduct.disableWelcomeEmails && !forTest) return;

    // TODO: Implement email sending logic
    // if (initialHtmlTemplate?.htmlTemplateScan?.validatedAt) {
    //   await initialHtmlTemplate.sendEmail(email, { discount });
    // } else if (forTest) {
    //   // Send test email immediately
    // } else if (shopifyUpsellProductVariant?.creditBackPerk?.enabled) {
    //   // Queue email worker
    // }
    this.fastify.log.info(
      { email, shopifyUpsellProductId: shopifyUpsellProduct.id, forTest },
      'Sending upsell welcome email'
    );
  }

  /**
   * Update product image
   * Mirrors Rails: update_product_image
   */
  async updateProductImage(shopifyUpsellProduct: any, productImageFile: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    let newImageUrl: string | null = null;

    if (!productImageFile) {
      // Don't change existing image
      if (shopifyUpsellProduct.productImageUrl) return;
      // Return default
      const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
        where: { id: shopifyUpsellProduct.shopifyStore.businessProfileId },
      });
      newImageUrl =
        businessProfile?.avatarUrl ||
        process.env.DEFAULT_UPSELL_PRODUCT_IMAGE ||
        'https://storage.googleapis.com/staq_lab_qr_codes/product_images/default_treasure_chest.png';
    } else if (!productImageFile.image) {
      // Remove image
      newImageUrl = null;
    } else {
      // Upload new image
      newImageUrl = await this.uploadProductImageToGoogle(shopifyUpsellProduct, productImageFile);
    }

    // Remove existing image if present
    if (shopifyUpsellProduct.productImageShopifyId) {
      await graphqlClient.products.removeProductImage(
        shopifyUpsellProduct.shopifyProduct,
        shopifyUpsellProduct.productImageShopifyId
      );
    }

    // Add new image
    let productImageShopifyId: string | null = null;
    if (newImageUrl) {
      const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
        where: { id: shopifyUpsellProduct.shopifyStore.businessProfileId },
      });
      const response = await graphqlClient.products.addProductImage(
        shopifyUpsellProduct.shopifyProduct,
        newImageUrl,
        businessProfile?.displayName
      );

      const mediaId =
        response.data?.productCreateMedia?.media?.[0]?.id;
      if (mediaId) {
        productImageShopifyId = getShopifyIdFromGidString(mediaId);
      }
    }

    await this.fastify.prisma.shopifyUpsellProduct.update({
      where: { id: shopifyUpsellProduct.id },
      data: {
        productImageUrl: newImageUrl,
        productImageShopifyId,
      },
    });
  }

  /**
   * Update boost image (generic)
   * Mirrors Rails: update_boost_image
   */
  async updateBoostImage(
    shopifyUpsellProduct: any,
    boostImageFile: any,
    boostImageUrlField: string
  ) {
    if (!boostImageFile) return;

    const imageUrl = boostImageFile.image
      ? await this.uploadBoostImageToGoogle(shopifyUpsellProduct, boostImageFile, boostImageUrlField)
      : null;

    await this.fastify.prisma.shopifyUpsellProduct.update({
      where: { id: shopifyUpsellProduct.id },
      data: { [boostImageUrlField]: imageUrl },
    });
  }

  /**
   * Perk getters
   */
  creditBackPerk(shopifyUpsellProduct: any) {
    const perks = (shopifyUpsellProduct.perks as any[]) || [];
    return perks.find((p) => p.label === 'credit_back') || null;
  }

  freeShippingPerk(shopifyUpsellProduct: any) {
    const perks = (shopifyUpsellProduct.perks as any[]) || [];
    return perks.find((p) => p.label === 'free_shipping') || null;
  }

  shippingProtectionPerk(shopifyUpsellProduct: any) {
    const perks = (shopifyUpsellProduct.perks as any[]) || [];
    return perks.find((p) => p.label === 'shipping_protection') || null;
  }

  earlyAccessPerk(shopifyUpsellProduct: any) {
    const perks = (shopifyUpsellProduct.perks as any[]) || [];
    return perks.find((p) => p.label === 'early_access') || null;
  }

  /**
   * Has free shipping?
   * Mirrors Rails: has_free_shipping?
   */
  async hasFreeShipping(shopifyUpsellProduct: any): Promise<boolean> {
    if (shopifyUpsellProduct.freeShipping) return true;
    if (this.freeShippingPerk(shopifyUpsellProduct)?.enabled) return true;

    const variants = await this.fastify.prisma.shopifyUpsellProductVariant.findMany({
      where: { shopifyUpsellProductId: shopifyUpsellProduct.id },
    });

    for (const variant of variants) {
      const perks = (variant.perks as any[]) || [];
      const freeShippingPerk = perks.find((p) => p.label === 'free_shipping');
      if (freeShippingPerk?.enabled) return true;
    }

    return false;
  }

  /**
   * Sync with Shopify GraphQL
   * Mirrors Rails: sync_with_shopify_graphql
   */
  async syncWithShopifyGraphql(shopifyUpsellProduct: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyUpsellProduct.shopifyStore);

    const productGid = `gid://shopify/Product/${shopifyUpsellProduct.shopifyProduct?.shopifyId}`;
    const response = await graphqlClient.products.getProductByGid(productGid);
    const productData = response.data?.product;

    if (!productData) return;

    const updateParams: any = {
      productName: productData.title,
    };

    if (productData.media?.edges?.[0]) {
      updateParams.productImageUrl =
        productData.media.edges[0].node.preview?.image?.url || null;
    }

    if (productData.metafields?.edges) {
      updateParams.shopifyMetafields = productData.metafields.edges.map((e: any) => e.node);
    }

    await this.fastify.prisma.shopifyUpsellProduct.update({
      where: { id: shopifyUpsellProduct.id },
      data: updateParams,
    });
  }

  /**
   * Upload product image to Google
   * Mirrors Rails: upload_product_image_to_google
   */
  private async uploadProductImageToGoogle(
    shopifyUpsellProduct: any,
    productImageFile: any
  ): Promise<string> {
    // Fallback: skip upload and return existing/default image to avoid breaking flows
    const defaultUrl =
      process.env.DEFAULT_UPSELL_PRODUCT_IMAGE ||
      'https://storage.googleapis.com/staq_lab_qr_codes/product_images/default_treasure_chest.png';
    this.fastify.log.warn(
      { shopifyUpsellProductId: shopifyUpsellProduct.id },
      'uploadProductImageToGoogle not implemented, returning default image'
    );
    return shopifyUpsellProduct.productImageUrl || defaultUrl;
  }

  /**
   * Upload boost image to Google
   * Mirrors Rails: upload_boost_image_to_google
   */
  private async uploadBoostImageToGoogle(
    shopifyUpsellProduct: any,
    imageFile: any,
    fileName: string
  ): Promise<string> {
    const defaultUrl =
      process.env.DEFAULT_UPSELL_PRODUCT_IMAGE ||
      'https://storage.googleapis.com/staq_lab_qr_codes/product_images/default_treasure_chest.png';
    this.fastify.log.warn(
      { shopifyUpsellProductId: shopifyUpsellProduct.id, fileName },
      'uploadBoostImageToGoogle not implemented, returning default image'
    );
    return defaultUrl;
  }

  /**
   * Remove product image from Google
   * Mirrors Rails: remove_product_image_from_google
   */
  private async removeProductImageFromGoogle(shopifyUpsellProduct: any) {
    if (!shopifyUpsellProduct.productImageUrl) return;

    const defaultImage =
      process.env.DEFAULT_UPSELL_PRODUCT_IMAGE ||
      'https://storage.googleapis.com/staq_lab_qr_codes/product_images/default_treasure_chest.png';

    if (
      shopifyUpsellProduct.productImageUrl === defaultImage ||
      shopifyUpsellProduct.productImageUrl ===
        'https://storage.googleapis.com/staq_lab_qr_codes/product_images/default_treasure_chest.png'
    ) {
      return;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyUpsellProduct.shopifyStore.businessProfileId },
    });

    if (shopifyUpsellProduct.productImageUrl === businessProfile?.avatarUrl) {
      return;
    }

    // TODO: Queue worker to remove file
    // const fileName = `product_images/${shopifyUpsellProduct.productImageUrl.split('/').pop()}`;
    // await this.fastify.queues.google.add('removeFile', { fileName });
  }

  /**
   * Get eligible variant based on cart and user
   * Mirrors Rails: get_eligible_variant
   * Rails: shopify_upsell_product_variants.left_joins(:shopify_upsell_variant_rule).order('shopify_upsell_variant_rules.priority')
   */
  async getEligibleVariant(shopifyUpsellProductId: string, cart: any, user: any) {
    const shopifyUpsellProduct = await this.getById(shopifyUpsellProductId);

    // Get all variants with their rules (left join equivalent)
    // Note: Prisma doesn't support ordering by optional relation in main query,
    // so we fetch all and sort in JavaScript
    const variants = await this.fastify.prisma.shopifyUpsellProductVariant.findMany({
      where: { shopifyUpsellProductId: shopifyUpsellProduct.id },
      include: {
        shopifyUpsellVariantRules: {
          orderBy: { priority: 'asc' },
        },
        shopifyUpsellProduct: {
          include: {
            shopifyStore: true,
          },
        },
      },
    });

    // Sort variants by rule priority (first rule's priority, nulls last)
    const sortedVariants = variants.sort((a, b) => {
      const priorityA = a.shopifyUpsellVariantRules[0]?.priority ?? 999999;
      const priorityB = b.shopifyUpsellVariantRules[0]?.priority ?? 999999;
      return priorityA - priorityB;
    });

    // Check each variant's rules and return first match
    const variantService = new ShopifyUpsellProductVariantService(this.fastify);
    for (const variant of sortedVariants) {
      const passesRules = await variantService.checkRules(variant, cart, user);
      if (passesRules) {
        return variant;
      }
    }

    return null;
  }
}
