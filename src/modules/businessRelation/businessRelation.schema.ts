// GraphQL schema definitions for BusinessRelation
// This mirrors the Rails BusinessRelation model

export const businessRelationTypeDefs = `
  extend type Query {
    businessRelation(id: ID!): BusinessRelation
    businessRelations: [BusinessRelation!]!
    businessRelationsByBusinessProfile(businessProfileId: ID!): [BusinessRelation!]!
    businessRelationsByUser(userId: ID!): [BusinessRelation!]!
  }

  type BusinessRelation {
    id: ID!
    businessProfileId: ID
    userId: ID
    uuid: String!
    businessOwner: Boolean
    relationType: BusinessRelationType!
    hidden: Boolean!
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile
    user: User
  }

  enum BusinessRelationType {
    ADMIN
    DEVELOPER
    SUPPORT
    VIEWER
    MEMBER
  }
`;

