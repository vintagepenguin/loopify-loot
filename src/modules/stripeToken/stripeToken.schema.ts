export const stripeTokenTypeDefs = `
  extend type Query {
    stripeToken(id: ID!): StripeToken
    stripeTokens: [StripeToken!]!
    stripeTokenByBusinessProfile(businessProfileId: ID!): StripeToken
  }

  type StripeToken {
    id: ID!
    businessProfileId: ID
    token: String
    cardType: String
    lastFour: String
    cardExpiration: String
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile
  }
`;

