import { GraphQLContext } from '../index';

export const orderDiscountUserResolvers = {
  Query: {
    orderDiscountUser: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.orderDiscountUser.getById(args.id);
    },
    orderDiscountUsers: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.orderDiscountUser.list();
    },
    orderDiscountUsersByDiscountUser: async (
      _parent: any,
      args: { discountUserId: string },
      context: GraphQLContext
    ) => {
      return context.services.orderDiscountUser.getByDiscountUserId(args.discountUserId);
    },
    orderDiscountUsersByOrder: async (
      _parent: any,
      args: { orderId: string },
      context: GraphQLContext
    ) => {
      return context.services.orderDiscountUser.getByOrderId(args.orderId);
    },
  },
  OrderDiscountUser: {
    id: (parent: any) => parent.id,
    discountUserId: (parent: any) => parent.discountUserId,
    orderId: (parent: any) => parent.orderId,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    discountUser: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.discountUser.loadById(parent.discountUserId);
    },
    order: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.order.loadById(parent.orderId);
    },
  },
};

