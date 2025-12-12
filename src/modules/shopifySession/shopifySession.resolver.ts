import { GraphQLContext } from '../index';

export const shopifySessionResolvers = {
  Query: {
    shopifySession: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifySession.getById(args.id);
    },
    shopifySessions: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifySession.list();
    },
    shopifySessionsByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifySession.getByShopifyStoreId(args.shopifyStoreId);
    },
    shopifySessionsByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifySession.getByUserId(args.userId);
    },
  },
  Mutation: {
    createShopifySession: async (
      _parent: any,
      args: {
        shopifyStoreId: string;
        userId: string;
        shopifyUserId: string;
        shopifyOrderId?: string;
        orderId?: string;
        shopifySessionToken?: any;
      },
      context: GraphQLContext
    ) => {
      return context.services.shopifySession.create({
        shopifyStoreId: args.shopifyStoreId,
        userId: args.userId,
        shopifyUserId: args.shopifyUserId,
        shopifyOrderId: args.shopifyOrderId,
        orderId: args.orderId,
        shopifySessionToken: args.shopifySessionToken,
      });
    },
  },
  ShopifySession: {
    id: (parent: any) => parent.id,
    uuid: (parent: any) => parent.uuid,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    businessProfileId: (parent: any) => parent.businessProfileId,
    shopifyUserId: (parent: any) => parent.shopifyUserId,
    userId: (parent: any) => parent.userId,
    shopifyId: (parent: any) => parent.shopifyId,
    shopifySessionToken: (parent: any) => parent.shopifySessionToken,
    shopifyOrderId: (parent: any) => parent.shopifyOrderId,
    orderId: (parent: any) => parent.orderId,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    shopifyUser: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyUser.loadById(parent.shopifyUserId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.user.loadById(parent.userId);
    },
    shopifyOrder: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyOrderId) return null;
      // shopifyOrderId is a String UUID that references ShopifyOrder.id
      return context.loaders.shopifyOrder.loadById(parent.shopifyOrderId);
    },
    order: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.orderId) return null;
      return context.loaders.order.loadById(parent.orderId);
    },
  },
};

