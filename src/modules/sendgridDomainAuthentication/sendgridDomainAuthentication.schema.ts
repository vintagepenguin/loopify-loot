export const sendgridDomainAuthenticationTypeDefs = `
  extend type Query {
    sendgridDomainAuthentication(id: ID!): SendgridDomainAuthentication
    sendgridDomainAuthentications: [SendgridDomainAuthentication!]!
    sendgridDomainAuthenticationsByBusinessProfile(businessProfileId: ID!): [SendgridDomainAuthentication!]!
  }

  type SendgridDomainAuthentication {
    id: ID!
    uuid: String
    sendgridId: String
    validated: Boolean!
    dnsRecords: JSON!
    domain: String
    businessProfileId: ID!
    subAccountUsername: String
    subAccountKey: String
    subAccountKeyId: String
    domainMigratedToSubAccount: Boolean!
    webhookId: String
    webhookSecret: String
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile!
  }
`;

