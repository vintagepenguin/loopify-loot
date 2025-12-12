// GraphQL schema definitions for User
// This mirrors the Rails User model

export const userTypeDefs = `
  extend type Query {
    user(id: ID!): User
    userByUuid(uuid: String!): User
    userByEmail(email: String!): User
    userByAuth0Id(auth0Id: String!): User
    oneTimePurchasers(businessProfileId: String): [User!]!
  }

  extend type Mutation {
    acceptTerms(userId: ID!): User!
    closeUser(userId: ID!): User!
  }

  type User {
    id: ID!
    uuid: String!
    email: String
    displayName: String
    issuer: String
    publicAddress: String
    avatarUrl: String
    settings: JSON
    paymentPreferences: JSON
    tosAcceptedAt: String
    closedAt: String
    oauthProvider: String
    website: String
    bio: String
    isActive: Boolean!
    signupSource: String!
    aiDecisionsOptedOut: Boolean!
    mobilePhoneNumber: String
    portalLastSeen: String
    auth0Id: String
    authConnectionType: String
    tourComplete: Boolean!
    dashboardTourComplete: Boolean!
    sidebarTourComplete: Boolean!
    lootboxTourComplete: Boolean!
    walletTourComplete: Boolean!
    integrationsTourComplete: Boolean!
    billingTourComplete: Boolean!
    customersTourComplete: Boolean!
    settingsTourComplete: Boolean!
    createdAt: String!
    updatedAt: String!
    businessProfiles: [BusinessProfile!]!
    businessRelations: [BusinessRelation!]!
    discounts: [Discount!]!
    orders: [Order!]!
    anonymousId: String!
    firstName(shopifyStoreId: ID!): String
    firstNameOrEmail(shopifyStoreId: ID!): String
    outstandingDiscountRedemption(businessProfileId: ID!): [Discount!]!
    soonestExpiringDiscount(businessProfileId: ID!): Discount
    unsubscribed(businessProfileId: ID!): Boolean!
    freeReturnOrders(businessProfileId: ID!): [Order!]!
    jwt: String!
    hashForDataRequest: UserDataRequestHash!
  }

  type UserDataRequestHash {
    id: String!
    email: String
    mobile_phone_number: String
    created_at: String!
  }

  scalar JSON
`;
