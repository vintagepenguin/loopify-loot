import { GraphQLContext } from '../index';

export const shopifyCollectionsProductResolvers = {
  Query: {
    shopifyCollectionsProduct: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollectionsProduct.getById(args.id);
    },
    shopifyCollectionsProducts: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollectionsProduct.list();
    },
    shopifyCollectionsProductsByCollection: async (
      _parent: any,
      args: { shopifyCollectionId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollectionsProduct.getByShopifyCollectionId(args.shopifyCollectionId);
    },
    shopifyCollectionsProductsByProduct: async (
      _parent: any,
      args: { shopifyProductId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollectionsProduct.getByShopifyProductId(args.shopifyProductId);
    },
  },
  ShopifyCollectionsProduct: {
    id: (parent: any) => parent.id,
    shopifyCollectionId: (parent: any) => parent.shopifyCollectionId,
    shopifyProductId: (parent: any) => parent.shopifyProductId,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyCollection: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyCollectionId) return null;
      return context.loaders.shopifyCollection.loadById(parent.shopifyCollectionId);
    },
    shopifyProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyProductId) return null;
      return context.loaders.shopifyProduct.loadById(parent.shopifyProductId);
    },
  },
};

