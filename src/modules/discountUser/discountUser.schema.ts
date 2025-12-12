// GraphQL schema definitions for DiscountUser
// This mirrors the Rails DiscountUser model

export const discountUserTypeDefs = `
  extend type Query {
    discountUser(id: ID!): DiscountUser
    discountUsers: [DiscountUser!]!
    discountUsersByDiscount(discountId: ID!): [DiscountUser!]!
    discountUsersByUser(userId: ID!): [DiscountUser!]!
  }

  type DiscountUser {
    id: ID!
    discountId: ID!
    userId: ID!
    discountRedeemedAt: String
    createdAt: String!
    updatedAt: String!
    discount: Discount!
    user: User!
    orderDiscountUser: OrderDiscountUser
    order: Order
  }
`;

