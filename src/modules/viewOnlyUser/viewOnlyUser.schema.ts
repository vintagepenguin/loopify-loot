export const viewOnlyUserTypeDefs = `
  extend type Query {
    viewOnlyUser(id: ID!): ViewOnlyUser
    viewOnlyUsers: [ViewOnlyUser!]!
    viewOnlyUsersByUser(userId: ID!): [ViewOnlyUser!]!
  }

  type ViewOnlyUser {
    id: ID!
    uuid: String!
    userId: ID!
    createdAt: String!
    updatedAt: String!
    user: User!
    shopifyProductViews: [ShopifyProductView!]!
  }
`;

