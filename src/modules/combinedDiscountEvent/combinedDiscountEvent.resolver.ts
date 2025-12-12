import { GraphQLContext } from '../index';

export const combinedDiscountEventResolvers = {
  Query: {
    combinedDiscountEvent: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.combinedDiscountEvent.getById(args.id);
    },
    combinedDiscountEvents: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.combinedDiscountEvent.list();
    },
    combinedDiscountEventsByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.combinedDiscountEvent.getByShopifyStoreId(args.shopifyStoreId);
    },
  },
  CombinedDiscountEvent: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    discountNodeId: (parent: any) => parent.discountNodeId,
    discountType: (parent: any) => parent.discountType,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyStoreId) return null;
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
  },
};

