// GraphQL schema definitions for OrderDiscountUser
// This mirrors the Rails OrderDiscountUser model

export const orderDiscountUserTypeDefs = `
  extend type Query {
    orderDiscountUser(id: ID!): OrderDiscountUser
    orderDiscountUsers: [OrderDiscountUser!]!
    orderDiscountUsersByDiscountUser(discountUserId: ID!): [OrderDiscountUser!]!
    orderDiscountUsersByOrder(orderId: ID!): [OrderDiscountUser!]!
  }

  type OrderDiscountUser {
    id: ID!
    discountUserId: ID!
    orderId: ID!
    createdAt: String!
    updatedAt: String!
    discountUser: DiscountUser!
    order: Order!
  }
`;

