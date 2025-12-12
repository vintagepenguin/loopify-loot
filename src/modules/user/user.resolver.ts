import { GraphQLContext } from '../index';

export const userResolvers = {
  Query: {
    user: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.user.getById(args.id);
    },
    userByUuid: async (
      _parent: any,
      args: { uuid: string },
      context: GraphQLContext
    ) => {
      return context.services.user.getByUuid(args.uuid);
    },
    userByEmail: async (
      _parent: any,
      args: { email: string },
      context: GraphQLContext
    ) => {
      return context.services.user.getByEmail(args.email);
    },
    userByAuth0Id: async (
      _parent: any,
      args: { auth0Id: string },
      context: GraphQLContext
    ) => {
      return context.services.user.getByAuth0Id(args.auth0Id);
    },
    oneTimePurchasers: async (
      _parent: any,
      args: { businessProfileId?: string },
      context: GraphQLContext
    ) => {
      return context.services.user.oneTimePurchasers(args.businessProfileId);
    },
  },
  Mutation: {
    acceptTerms: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.acceptTerms(args.userId);
    },
    closeUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.close(args.userId);
    },
  },
  User: {
    id: (parent: any) => parent.id,
    uuid: (parent: any) => parent.uuid,
    email: (parent: any, _args: any, context: GraphQLContext) => {
      // Restrict email to current user (parity with Rails only_avail_to_current_user!)
      const currentUserId = (context as any)?.authUserId || (context as any)?.userId;
      if (currentUserId && currentUserId === parent.id) {
        return parent.email;
      }
      return null;
    },
    displayName: (parent: any) => parent.displayName,
    issuer: (parent: any) => parent.issuer,
    publicAddress: (parent: any) => parent.publicAddress,
    avatarUrl: (parent: any) => parent.avatarUrl,
    settings: (parent: any) => parent.settings,
    paymentPreferences: (parent: any) => parent.paymentPreferences,
    tosAcceptedAt: (parent: any) => parent.tosAcceptedAt?.toISOString(),
    closedAt: (parent: any) => parent.closedAt?.toISOString(),
    oauthProvider: (parent: any) => parent.oauthProvider,
    website: (parent: any) => parent.website,
    bio: (parent: any) => parent.bio,
    isActive: (parent: any) => parent.isActive,
    signupSource: (parent: any) => parent.signupSource,
    aiDecisionsOptedOut: (parent: any) => parent.aiDecisionsOptedOut,
    mobilePhoneNumber: (parent: any) => parent.mobilePhoneNumber,
    portalLastSeen: (parent: any) => parent.portalLastSeen?.toISOString(),
    auth0Id: (parent: any) => parent.auth0Id,
    authConnectionType: (parent: any) => parent.authConnectionType,
    tourComplete: (parent: any) => parent.tourComplete,
    dashboardTourComplete: (parent: any) => parent.dashboardTourComplete,
    sidebarTourComplete: (parent: any) => parent.sidebarTourComplete,
    lootboxTourComplete: (parent: any) => parent.lootboxTourComplete,
    walletTourComplete: (parent: any) => parent.walletTourComplete,
    integrationsTourComplete: (parent: any) => parent.integrationsTourComplete,
    billingTourComplete: (parent: any) => parent.billingTourComplete,
    customersTourComplete: (parent: any) => parent.customersTourComplete,
    settingsTourComplete: (parent: any) => parent.settingsTourComplete,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfiles: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.fastify.prisma.businessProfile.findMany({
        where: { userId: parent.id },
      });
    },
    businessRelations: async (parent: any, _args: {}, context: GraphQLContext) => {
      const currentUserId = (context as any)?.authUserId || (context as any)?.userId;
      if (!currentUserId || currentUserId !== parent.id) {
        return [];
      }
      return context.fastify.prisma.businessRelation.findMany({
        where: { userId: parent.id },
      });
    },
    discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.discount.getByUserId(parent.id);
    },
    orders: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.order.getByUserId(parent.id);
    },
    anonymousId: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.user.anonymousId(parent.id);
    },
    firstName: async (
      parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.firstName(parent.id, args.shopifyStoreId);
    },
    firstNameOrEmail: async (
      parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.firstNameOrEmail(parent.id, args.shopifyStoreId);
    },
    outstandingDiscountRedemption: async (
      parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.outstandingDiscountRedemption(parent.id, args.businessProfileId);
    },
    soonestExpiringDiscount: async (
      parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.soonestExpiringDiscount(parent.id, args.businessProfileId);
    },
    unsubscribed: async (
      parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.unsubscribed(parent.id, args.businessProfileId);
    },
    freeReturnOrders: async (
      parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.user.getFreeReturnOrders(parent.id, args.businessProfileId);
    },
    jwt: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.user.jwt(parent.id);
    },
    hashForDataRequest: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.user.hashForDataRequest(parent.id);
    },
  },
};
