import { GraphQLContext } from '../index';

export const shopifyOrderResolvers = {
  Query: {
    shopifyOrder: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyOrder.getById(args.id);
    },
    shopifyOrders: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyOrder.list();
    },
    shopifyOrdersByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyOrder.getByShopifyStoreId(args.shopifyStoreId);
    },
    shopifyOrdersByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyOrder.getByUserId(args.userId);
    },
    shopifyOrdersByEmail: async (
      _parent: any,
      args: { email: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyOrder.getByEmail(args.email);
    },
  },
  ShopifyOrder: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    shopifyId: (parent: any) => parent.shopifyId,
    status: (parent: any) => parent.status,
    subtotalCents: (parent: any) => parent.subtotalCents,
    totalCents: (parent: any) => parent.totalCents,
    email: (parent: any) => parent.email,
    cancelledAt: (parent: any) => parent.cancelledAt?.toISOString(),
    userId: (parent: any) => parent.userId,
    creationSource: (parent: any) => parent.creationSource,
    fulfillmentStatus: (parent: any) => parent.fulfillmentStatus,
    discountCodeUsed: (parent: any) => parent.discountCodeUsed,
    finalizedAt: (parent: any) => parent.finalizedAt?.toISOString(),
    rawData: (parent: any) => parent.rawData,
    ip: (parent: any) => parent.ip,
    userAgent: (parent: any) => parent.userAgent,
    productsCreated: (parent: any) => parent.productsCreated,
    confirmationNumber: (parent: any) => parent.confirmationNumber,
    shippingZipCode: (parent: any) => parent.shippingZipCode,
    returnStatus: (parent: any) => parent.returnStatus,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.user.loadById(parent.userId);
    },
    orders: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.order.getByShopifyOrderId(parent.shopifyId);
    },
    shopifySessions: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifySession.getByShopifyOrderId(parent.id);
    },
    shopifyDiscounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.fastify.prisma.shopifyDiscount.findMany({
        where: { shopifyOrderId: parent.shopifyId },
        orderBy: { createdAt: 'desc' },
      });
    },
    firstName: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.firstName(parent);
    },
    shopifyProducts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.shopifyProducts(parent);
    },
    shopifyGid: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.shopifyGid(parent);
    },
    orderDiscountPercent: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.orderDiscountPercent(parent);
    },
    orderOverDiscounted: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.orderOverDiscounted(parent);
    },
    refundedUpsellProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.refundedUpsellProduct(parent);
    },
    getVariantsFromLineItems: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyOrder.getVariantsFromLineItems(parent);
    },
  },
  Query: {
    shopifyOrderByShopifyId: async (
      _parent: any,
      args: { shopifyId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyOrder.getByShopifyId(args.shopifyId);
    },
  },
  Mutation: {
    addFinalizedTagToOrder: async (
      _parent: any,
      args: { shopifyOrderId: string },
      context: GraphQLContext
    ) => {
      const order = await context.services.shopifyOrder.getById(args.shopifyOrderId);
      await context.services.shopifyOrder.addFinalizedTagToOrder(order);
      return true;
    },
    addStaqDiscountTagToOrder: async (
      _parent: any,
      args: { shopifyOrderId: string },
      context: GraphQLContext
    ) => {
      const order = await context.services.shopifyOrder.getById(args.shopifyOrderId);
      await context.services.shopifyOrder.addStaqDiscountTagToOrder(order);
      return true;
    },
    fulfillUpsellProductOrder: async (
      _parent: any,
      args: { shopifyOrderId: string },
      context: GraphQLContext
    ) => {
      const order = await context.services.shopifyOrder.getById(args.shopifyOrderId);
      await context.services.shopifyOrder.fulfillUpsellProductOrder(order);
      return true;
    },
    updateOrderFromApi: async (
      _parent: any,
      args: { shopifyOrderId: string },
      context: GraphQLContext
    ) => {
      const order = await context.services.shopifyOrder.getById(args.shopifyOrderId);
      await context.services.shopifyOrder.updateFromApi(order);
      return true;
    },
    processShopifyOrder: async (
      _parent: any,
      args: { shopifyOrderId: string },
      context: GraphQLContext
    ) => {
      const order = await context.services.shopifyOrder.getById(args.shopifyOrderId);
      await context.services.shopifyOrder.processShopifyOrder(order);
      return true;
    },
  },
};

