import { GraphQLContext } from '../index';

export const viewOnlyUserResolvers = {
  Query: {
    viewOnlyUser: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.viewOnlyUser.getById(args.id);
    },
    viewOnlyUsers: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.viewOnlyUser.list();
    },
    viewOnlyUsersByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.viewOnlyUser.getByUserId(args.userId);
    },
  },
  ViewOnlyUser: {
    id: (parent: any) => parent.id,
    uuid: (parent: any) => parent.uuid,
    userId: (parent: any) => parent.userId,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.user.loadById(parent.userId);
    },
    shopifyProductViews: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyProductView.getByViewOnlyUserUuid(parent.uuid);
    },
  },
};

