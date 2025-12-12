import { GraphQLContext } from '../index';

export const shopifyDiscountResolvers = {
  Query: {
    shopifyDiscount: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscount.getById(args.id);
    },
    shopifyDiscounts: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscount.list();
    },
    shopifyDiscountsByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscount.getByShopifyStoreId(args.shopifyStoreId);
    },
    shopifyDiscountsByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscount.getByUserId(args.userId);
    },
  },
  ShopifyDiscount: {
    id: (parent: any) => parent.id,
    discountCode: (parent: any) => parent.discountCode,
    shopifyDiscountCodeId: (parent: any) => parent.shopifyDiscountCodeId,
    shopifyOrderId: (parent: any) => parent.shopifyOrderId,
    userId: (parent: any) => parent.userId,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    amountCents: (parent: any) => parent.amountCents,
    uuid: (parent: any) => parent.uuid,
    discountType: (parent: any) => parent.discountType,
    deletedInShopify: (parent: any) => parent.deletedInShopify,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyStoreId) return null;
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.userId) return null;
      return context.loaders.user.loadById(parent.userId);
    },
    shopifyOrder: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyOrderId) return null;
      return context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
    },
    discount: async (parent: any, _args: {}, context: GraphQLContext) => {
      const discount = await context.fastify.prisma.discount.findFirst({
        where: { shopifyDiscountId: parent.id },
      });
      return discount;
    },
    discountCodeNodeGid: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyDiscount.discountCodeNodeGid(parent);
    },
    getFromShopifyApi: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyDiscount.getFromShopifyApi(parent);
    },
  },
  Query: {
    shopifyDiscountByCode: async (
      _parent: any,
      args: { discountCode: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscount.getByDiscountCode(args.discountCode);
    },
    getDiscountFromShopifyApi: async (
      _parent: any,
      args: { shopifyDiscountId: string },
      context: GraphQLContext
    ) => {
      const discount = await context.services.shopifyDiscount.getById(args.shopifyDiscountId);
      return context.services.shopifyDiscount.getFromShopifyApi(discount);
    },
  },
  Mutation: {
    generateDiscountCode: async (
      _parent: any,
      args: { shopifyDiscountId: string; userIds?: string[] },
      context: GraphQLContext
    ) => {
      const discount = await context.services.shopifyDiscount.getById(args.shopifyDiscountId);
      const users = args.userIds
        ? await Promise.all(args.userIds.map((id) => context.services.user.getById(id)))
        : [];
      return context.services.shopifyDiscount.generateDiscountCode(discount, users);
    },
    createUnlimitedUseDiscount: async (
      _parent: any,
      args: { shopifyDiscountId: string; userIds?: string[] },
      context: GraphQLContext
    ) => {
      const discount = await context.services.shopifyDiscount.getById(args.shopifyDiscountId);
      const users = args.userIds
        ? await Promise.all(args.userIds.map((id) => context.services.user.getById(id)))
        : [];
      return context.services.shopifyDiscount.createUnlimitedUseDiscount(discount, users);
    },
    deleteDiscountInShopify: async (
      _parent: any,
      args: { shopifyDiscountId: string },
      context: GraphQLContext
    ) => {
      const discount = await context.services.shopifyDiscount.getById(args.shopifyDiscountId);
      await context.services.shopifyDiscount.deleteInShopify(discount);
      return true;
    },
  },
};

