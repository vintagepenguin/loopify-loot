import { GraphQLContext } from '../index';

export const generalBrandingResolvers = {
  Query: {
    generalBranding: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.generalBranding.getById(args.id);
    },
    generalBrandings: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.generalBranding.list();
    },
    generalBrandingsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.generalBranding.getByBusinessProfileId(args.businessProfileId);
    },
  },
  GeneralBranding: {
    id: (parent: any) => parent.id,
    businessProfileId: (parent: any) => parent.businessProfileId,
    name: (parent: any) => parent.name,
    brandingJson: (parent: any) => parent.brandingJson,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.businessProfileId) return null;
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
  },
};

