import { GraphQLContext } from '../index';

export const shopifyStoreResolvers = {
  Query: {
    shopifyStore: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.getById(args.id);
    },
    shopifyStores: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.list();
    },
    shopifyStoreByUuid: async (
      _parent: any,
      args: { uuid: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.getByUuid(args.uuid);
    },
    shopifyStoreByDomain: async (
      _parent: any,
      args: { shopifyDomain: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.getByShopifyDomain(args.shopifyDomain);
    },
    shopifyStoreByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.getByBusinessProfileId(args.businessProfileId);
    },
    shopifyApiOrderCount: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyStore.shopifyApiOrderCount(store);
    },
    onlineStoreSalesChannelId: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyStore.onlineStoreSalesChannelId(store);
    },
    accessScopes: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyStore.accessScopes(store);
    },
    appEnabledOnTheme: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyStore.appEnabledOnTheme(store);
    },
  },
  Mutation: {
    syncProducts: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.syncProducts(store);
      return true;
    },
    syncOrders: async (
      _parent: any,
      args: {
        shopifyStoreId: string;
        syncOrdersMaximumDate?: string;
        persist?: boolean;
        crawl?: boolean;
      },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.syncOrders(store, {
        syncOrdersMaximumDate: args.syncOrdersMaximumDate,
        persist: args.persist,
        crawl: args.crawl,
      });
      return true;
    },
    syncUsers: async (
      _parent: any,
      args: { shopifyStoreId: string; nextPageInfo?: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.syncUsers(store, args.nextPageInfo);
      return true;
    },
    generateDiscount: async (
      _parent: any,
      args: { shopifyStoreId: string; amountCents: number },
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.generateDiscount(args.shopifyStoreId, args.amountCents);
    },
    createRecurringApplicationCharge: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyStore.createRecurringApplicationCharge(store);
    },
    startSegmentSync: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.startSegmentSync(store);
      return true;
    },
    checkAppAgent: async (
      _parent: any,
      args: { shopifyStoreId: string; staqAgentHeader: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.checkAppAgent(store, args.staqAgentHeader);
      return true;
    },
    getAndStoreCurrencyCode: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.getAndStoreCurrencyCode(store);
      return true;
    },
    calculateHistoricalMetrics: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.calculateHistoricalMetrics(store);
      return true;
    },
    getHistoricalOrders: async (
      _parent: any,
      args: { shopifyStoreId: string; createdAtMin?: string; createdAtMax?: string },
      context: GraphQLContext
    ) => {
      await context.services.shopifyStore.getHistoricalOrders(
        args.shopifyStoreId,
        args.createdAtMin ? new Date(args.createdAtMin) : undefined,
        args.createdAtMax ? new Date(args.createdAtMax) : undefined
      );
      return true;
    },
    getMissingOrderShopifyIds: async (
      _parent: any,
      args: { shopifyStoreId: string; limit?: number; startDate?: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyStore.getMissingOrderShopifyIds(
        store,
        args.limit,
        args.startDate ? new Date(args.startDate) : undefined
      );
    },
    syncMissingOrdersFromShopifyIds: async (
      _parent: any,
      args: { shopifyStoreId: string; missingOrderIds: string[] },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.syncMissingOrdersFromShopifyIds(store, args.missingOrderIds);
      return true;
    },
    uninstallAppFromStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyStore.uninstallAppFromStore(store);
      return true;
    },
    updateShopifyStoreAccessToken: async (
      _parent: any,
      args: { shopifyStoreId: string; accessToken: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyStore.updateAccessToken(args.shopifyStoreId, args.accessToken);
    },
  },
  ShopifyStore: {
    id: (parent: any) => parent.id,
    businessProfileId: (parent: any) => parent.businessProfileId,
    uuid: (parent: any) => parent.uuid,
    shopifyDomain: (parent: any) => parent.shopifyDomain,
    accessToken: (parent: any) => parent.accessToken,
    shopifyApplicationChargeId: (parent: any) => parent.shopifyApplicationChargeId,
    applicationAccepted: (parent: any) => parent.applicationAccepted,
    finalizedTag: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.finalizedTag(parent);
    },
    walletLastSeenAt: (parent: any) => parent.walletLastSeenAt?.toISOString(),
    productDealBlockLastSeenAt: (parent: any) => parent.productDealBlockLastSeenAt?.toISOString(),
    upsellLastSeenAt: (parent: any) => parent.upsellLastSeenAt?.toISOString(),
    checkoutLastSeenAt: (parent: any) => parent.checkoutLastSeenAt?.toISOString(),
    currencyCode: (parent: any) => parent.currencyCode,
    historicalOrderMetrics: (parent: any) => parent.historicalOrderMetrics,
    isSubscriptionStore: (parent: any) => parent.isSubscriptionStore,
    firstTimeCustomersOnly: (parent: any) => parent.firstTimeCustomersOnly,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.businessProfileId) return null;
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    shopifyUpsellProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyUpsellProduct.loadByShopifyStoreId(parent.id);
    },
    upsellCartToggleEnabled: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.upsellCartToggleEnabled(parent);
    },
    clientTimeZone: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.clientTimeZone(parent);
    },
    shopifyApiOrderCount: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.shopifyApiOrderCount(parent);
    },
    onlineStoreSalesChannelId: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.onlineStoreSalesChannelId(parent);
    },
    accessScopes: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.accessScopes(parent);
    },
    appEnabledOnTheme: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.appEnabledOnTheme(parent);
    },
    shopifyUpsellProductVariantForSubscription: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyStore.shopifyUpsellProductVariantForSubscription(parent);
    },
  },
};

