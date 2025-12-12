import { GraphQLContext } from '../index';

export const shopifyUserResolvers = {
  Query: {
    shopifyUser: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUser.getById(args.id);
    },
    shopifyUsers: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyUser.list();
    },
    shopifyUsersByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUser.getByShopifyStoreId(args.shopifyStoreId);
    },
    shopifyUsersByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUser.getByUserId(args.userId);
    },
  },
  ShopifyUser: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    userId: (parent: any) => parent.userId,
    shopifyId: (parent: any) => parent.shopifyId,
    firstName: (parent: any) => parent.firstName,
    acceptsMarketing: (parent: any) => parent.acceptsMarketing,
    uuid: (parent: any) => parent.uuid,
    emailOptedOut: (parent: any) => parent.emailOptedOut,
    firstTimeUpsellPurchaseComplete: (parent: any) => parent.firstTimeUpsellPurchaseComplete,
    vipExpiresAt: (parent: any) => parent.vipExpiresAt?.toISOString(),
    integrationIds: (parent: any) => parent.integrationIds,
    isSubscriptionUser: (parent: any) => parent.isSubscriptionUser,
    hasSecondSubscription: (parent: any) => parent.hasSecondSubscription,
    hasFirstSubscription: (parent: any) => parent.hasFirstSubscription,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.user.loadById(parent.userId);
    },
    shopifySessions: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifySession.getByShopifyUserId(parent.id);
    },
    email: async (parent: any, _args: {}, context: GraphQLContext) => {
      const user = await context.loaders.user.loadById(parent.userId);
      return user?.email || null;
    },
    shopifyGid: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.shopifyGid(parent);
    },
    discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.discounts(parent);
    },
    klaviyoId: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.getKlaviyoId(parent);
    },
    omnisendId: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.getOmnisendId(parent);
    },
    vipActive: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.vipActive(parent);
    },
    isStillASubscriptionUser: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.isStillASubscriptionUser(parent);
    },
    stillHasSecondSubscription: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.stillHasSecondSubscription(parent);
    },
    discountsFromSubscriptionVariantPurchase: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.discountsFromSubscriptionVariantPurchase(parent);
    },
    subscriptionFreeShippingDiscount: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.subscriptionFreeShippingDiscount(parent);
    },
    subscriptionPercentOffDiscount: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUser.subscriptionPercentOffDiscount(parent);
    },
  },
  Query: {
    shopifyUserByShopifyId: async (
      _parent: any,
      args: { shopifyId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUser.getByShopifyId(args.shopifyId);
    },
  },
  Mutation: {
    createShopifyUser: async (
      _parent: any,
      args: { email: string; shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyUser.createInShopify(args.email, store);
    },
    syncUserToKlaviyo: async (
      _parent: any,
      args: { shopifyUserId: string },
      context: GraphQLContext
    ) => {
      const shopifyUser = await context.services.shopifyUser.getById(args.shopifyUserId);
      await context.services.shopifyUser.syncToKlaviyo(shopifyUser);
      return true;
    },
  },
};

