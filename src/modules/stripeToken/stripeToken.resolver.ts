import { GraphQLContext } from '../index';

export const stripeTokenResolvers = {
  Query: {
    stripeToken: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.stripeToken.getById(args.id);
    },
    stripeTokens: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.stripeToken.list();
    },
    stripeTokenByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.stripeToken.getByBusinessProfileId(args.businessProfileId);
    },
  },
  StripeToken: {
    id: (parent: any) => parent.id,
    businessProfileId: (parent: any) => parent.businessProfileId,
    token: (parent: any) => parent.token,
    cardType: (parent: any) => parent.cardType,
    lastFour: (parent: any) => parent.lastFour,
    cardExpiration: (parent: any) => parent.cardExpiration,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.businessProfileId) return null;
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
  },
};

