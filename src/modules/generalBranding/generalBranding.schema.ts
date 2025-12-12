export const generalBrandingTypeDefs = `
  extend type Query {
    generalBranding(id: ID!): GeneralBranding
    generalBrandings: [GeneralBranding!]!
    generalBrandingsByBusinessProfile(businessProfileId: ID!): [GeneralBranding!]!
  }

  type GeneralBranding {
    id: ID!
    businessProfileId: ID
    name: String!
    brandingJson: JSON!
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile
  }
`;

