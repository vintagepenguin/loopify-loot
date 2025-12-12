import { GraphQLContext } from '../index';

export const businessRelationResolvers = {
  Query: {
    businessRelation: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.businessRelation.getById(args.id);
    },
    businessRelations: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.businessRelation.list();
    },
    businessRelationsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.businessRelation.getByBusinessProfileId(args.businessProfileId);
    },
    businessRelationsByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.businessRelation.getByUserId(args.userId);
    },
  },
  BusinessRelation: {
    id: (parent: any) => parent.id,
    businessProfileId: (parent: any) => parent.businessProfileId,
    userId: (parent: any) => parent.userId,
    uuid: (parent: any) => parent.uuid,
    businessOwner: (parent: any) => parent.businessOwner,
    relationType: (parent: any) => parent.relationType,
    hidden: (parent: any) => parent.hidden,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.businessProfileId) return null;
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.userId) return null;
      return context.loaders.user.loadById(parent.userId);
    },
  },
};

