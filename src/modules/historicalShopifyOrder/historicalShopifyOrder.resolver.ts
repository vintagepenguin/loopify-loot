import { GraphQLContext } from '../index';

export const historicalShopifyOrderResolvers = {
  Query: {
    historicalShopifyOrder: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.historicalShopifyOrder.getById(args.id);
    },
    historicalShopifyOrders: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.historicalShopifyOrder.list();
    },
    historicalShopifyOrdersByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.historicalShopifyOrder.getByShopifyStoreId(args.shopifyStoreId);
    },
  },
  HistoricalShopifyOrder: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    shopifyId: (parent: any) => parent.shopifyId,
    shopifyCustomerId: (parent: any) => parent.shopifyCustomerId,
    totalCents: (parent: any) => parent.totalCents,
    financialStatus: (parent: any) => parent.financialStatus,
    orderPlacedAt: (parent: any) => parent.orderPlacedAt?.toISOString(),
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyStoreId) return null;
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
  },
};

