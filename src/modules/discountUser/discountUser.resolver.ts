import { GraphQLContext } from '../index';

export const discountUserResolvers = {
  Query: {
    discountUser: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.discountUser.getById(args.id);
    },
    discountUsers: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.discountUser.list();
    },
    discountUsersByDiscount: async (
      _parent: any,
      args: { discountId: string },
      context: GraphQLContext
    ) => {
      return context.services.discountUser.getByDiscountId(args.discountId);
    },
    discountUsersByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.discountUser.getByUserId(args.userId);
    },
  },
  DiscountUser: {
    id: (parent: any) => parent.id,
    discountId: (parent: any) => parent.discountId,
    userId: (parent: any) => parent.userId,
    discountRedeemedAt: (parent: any) =>
      parent.discountRedeemedAt?.toISOString() || null,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    discount: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.discount.loadById(parent.discountId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.user.loadById(parent.userId);
    },
    orderDiscountUser: async (parent: any, _args: {}, context: GraphQLContext) => {
      const orderDiscountUser = await context.fastify.prisma.orderDiscountUser.findFirst({
        where: { discountUserId: parent.id },
      });
      return orderDiscountUser || null;
    },
    order: async (parent: any, _args: {}, context: GraphQLContext) => {
      const orderDiscountUser = await context.fastify.prisma.orderDiscountUser.findFirst({
        where: { discountUserId: parent.id },
        include: { order: true },
      });
      return orderDiscountUser?.order || null;
    },
  },
};

