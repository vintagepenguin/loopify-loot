import { GraphQLContext } from '../index';

export const sendgridDomainAuthenticationResolvers = {
  Query: {
    sendgridDomainAuthentication: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.sendgridDomainAuthentication.getById(args.id);
    },
    sendgridDomainAuthentications: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.sendgridDomainAuthentication.list();
    },
    sendgridDomainAuthenticationsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.sendgridDomainAuthentication.getByBusinessProfileId(args.businessProfileId);
    },
  },
  SendgridDomainAuthentication: {
    id: (parent: any) => parent.id,
    uuid: (parent: any) => parent.uuid,
    sendgridId: (parent: any) => parent.sendgridId,
    validated: (parent: any) => parent.validated,
    dnsRecords: (parent: any) => parent.dnsRecords,
    domain: (parent: any) => parent.domain,
    businessProfileId: (parent: any) => parent.businessProfileId,
    subAccountUsername: (parent: any) => parent.subAccountUsername,
    subAccountKey: (parent: any) => parent.subAccountKey,
    subAccountKeyId: (parent: any) => parent.subAccountKeyId,
    domainMigratedToSubAccount: (parent: any) => parent.domainMigratedToSubAccount,
    webhookId: (parent: any) => parent.webhookId,
    webhookSecret: (parent: any) => parent.webhookSecret,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
  },
};

