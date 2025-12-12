import { GraphQLContext } from '../index';

export const shopifyProductViewResolvers = {
  Query: {
    shopifyProductView: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProductView.getById(args.id);
    },
    shopifyProductViews: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyProductView.list();
    },
    shopifyProductViewsByProduct: async (
      _parent: any,
      args: { shopifyProductId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProductView.getByShopifyProductId(args.shopifyProductId);
    },
  },
  ShopifyProductView: {
    id: (parent: any) => parent.id,
    viewOnlyUserUuid: (parent: any) => parent.viewOnlyUserUuid,
    shopifyProductId: (parent: any) => parent.shopifyProductId,
    variantId: (parent: any) => parent.variantId,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyProduct.loadById(parent.shopifyProductId);
    },
  },
};

