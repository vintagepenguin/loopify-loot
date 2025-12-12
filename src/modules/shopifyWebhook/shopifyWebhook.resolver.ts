import { GraphQLContext } from '../index';

export const shopifyWebhookResolvers = {
  Query: {
    shopifyWebhook: async (_parent: any, args: { id: string }, context: GraphQLContext) => {
      return context.services.shopifyWebhook.getById(args.id);
    },
    shopifyWebhooks: async (_parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyWebhook.list();
    },
    shopifyWebhooksByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyWebhook.getByShopifyStoreId(args.shopifyStoreId);
    },
    shopifyWebhookByShopifyId: async (
      _parent: any,
      args: { shopifyId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyWebhook.getByShopifyId(args.shopifyId);
    },
  },
  Mutation: {
    createWebhookForStore: async (
      _parent: any,
      args: { shopifyStoreId: string; topic: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      return context.services.shopifyWebhook.createForStore(store, args.topic);
    },
    syncWebhooksForStore: async (_parent: any, args: { shopifyStoreId: string }, context: GraphQLContext) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyWebhook.syncForStore(store);
      return true;
    },
    removeWebhookFromShopify: async (
      _parent: any,
      args: { shopifyWebhookId: string },
      context: GraphQLContext
    ) => {
      const webhook = await context.services.shopifyWebhook.getById(args.shopifyWebhookId);
      await context.services.shopifyWebhook.removeFromShopify(webhook);
      return true;
    },
    createAllWebhooksForStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      const store = await context.services.shopifyStore.getById(args.shopifyStoreId);
      await context.services.shopifyWebhook.createAllForStore(store);
      return true;
    },
  },
  ShopifyWebhook: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    shopifyId: (parent: any) => parent.shopifyId,
    apiVersion: (parent: any) => parent.apiVersion,
    topic: (parent: any) => parent.topic,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
  },
};

