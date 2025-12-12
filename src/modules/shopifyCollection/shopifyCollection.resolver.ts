import { GraphQLContext } from '../index';

export const shopifyCollectionResolvers = {
  Query: {
    shopifyCollection: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollection.getById(args.id);
    },
    shopifyCollections: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollection.list();
    },
    shopifyCollectionsByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollection.getByShopifyStoreId(args.shopifyStoreId);
    },
  },
  ShopifyCollection: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    shopifyId: (parent: any) => parent.shopifyId,
    title: (parent: any) => parent.title,
    bodyHtml: (parent: any) => parent.bodyHtml,
    handle: (parent: any) => parent.handle,
    image: (parent: any) => parent.image,
    productIds: (parent: any) => parent.productIds,
    uuid: (parent: any) => parent.uuid,
    collectionType: (parent: any) => parent.collectionType,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyStoreId) return null;
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    shopifyCollectionsProducts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollectionsProduct.getByShopifyCollectionId(parent.id);
    },
    shopifyGid: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollection.shopifyGid(parent);
    },
    imageUrl: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollection.image(parent);
    },
    products: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollection.products(parent);
    },
    formattedTitle: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollection.formattedTitle(parent);
    },
    upsellProductInCollection: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollection.upsellProductInCollection(parent);
    },
  },
  Query: {
    shopifyCollectionByShopifyId: async (
      _parent: any,
      args: { shopifyId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyCollection.getByShopifyId(args.shopifyId);
    },
  },
  Mutation: {
    syncCollectionProducts: async (
      _parent: any,
      args: { shopifyCollectionId: string },
      context: GraphQLContext
    ) => {
      const collection = await context.services.shopifyCollection.getById(args.shopifyCollectionId);
      await context.services.shopifyCollection.syncProducts(collection);
      return true;
    },
    updateCollectionFromShopifyApi: async (
      _parent: any,
      args: { shopifyCollectionId: string },
      context: GraphQLContext
    ) => {
      const collection = await context.services.shopifyCollection.getById(args.shopifyCollectionId);
      await context.services.shopifyCollection.updateFromShopifyApi(collection);
      return true;
    },
  },
};

