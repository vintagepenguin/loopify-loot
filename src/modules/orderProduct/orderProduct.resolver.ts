import { GraphQLContext } from '../index';

export const orderProductResolvers = {
  Query: {
    orderProduct: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.orderProduct.getById(args.id);
    },
    orderProducts: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.orderProduct.list();
    },
    orderProductsByOrder: async (
      _parent: any,
      args: { orderId: string },
      context: GraphQLContext
    ) => {
      return context.services.orderProduct.getByOrderId(args.orderId);
    },
    orderProductsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.orderProduct.getByBusinessProfileId(args.businessProfileId);
    },
    orderProductsByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.orderProduct.getByShopifyStoreId(args.shopifyStoreId);
    },
  },
  OrderProduct: {
    id: (parent: any) => parent.id,
    orderId: (parent: any) => parent.orderId,
    businessProfileId: (parent: any) => parent.businessProfileId,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    userId: (parent: any) => parent.userId,
    shopifyOrderId: (parent: any) => parent.shopifyOrderId,
    lineItemId: (parent: any) => parent.lineItemId,
    shopifyProductId: (parent: any) => parent.shopifyProductId,
    shopifyVariantId: (parent: any) => parent.shopifyVariantId,
    sku: (parent: any) => parent.sku,
    title: (parent: any) => parent.title,
    variantTitle: (parent: any) => parent.variantTitle,
    quantity: (parent: any) => parent.quantity,
    price: (parent: any) => parent.price?.toNumber?.() ?? parent.price,
    totalDiscount: (parent: any) => parent.totalDiscount?.toNumber?.() ?? parent.totalDiscount,
    taxable: (parent: any) => parent.taxable,
    requiresShipping: (parent: any) => parent.requiresShipping,
    fulfillmentStatus: (parent: any) => parent.fulfillmentStatus,
    vendor: (parent: any) => parent.vendor,
    grams: (parent: any) => parent.grams,
    taxLines: (parent: any) => parent.taxLines,
    priceSet: (parent: any) => parent.priceSet,
    preTaxPrice: (parent: any) => parent.preTaxPrice?.toNumber?.() ?? parent.preTaxPrice,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    order: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.order.loadById(parent.orderId);
    },
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.user.loadById(parent.userId);
    },
  },
};

