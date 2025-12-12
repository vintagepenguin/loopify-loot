// GraphQL schema definitions for Money
// This mirrors the Rails MoneyType

export const moneyTypeDefs = `
  type Money {
    currency: JSON
    cents: Int
    float: Float
    formatted: String
  }
`;

