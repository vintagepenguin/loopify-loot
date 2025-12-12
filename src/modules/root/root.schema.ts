// GraphQL schema definitions for root Query type
// This mirrors the Rails QueryType

export const rootTypeDefs = `
  extend type Query {
    me: User
    users(ids: [String!]): [User!]!
    business_profile(id: String): BusinessProfile
    business(username: String!): BusinessProfile
    app_config: AppConfig
    entity(username: String!): Entity
    business_profile_by_host: BusinessProfile
    user_details_by_anon_uuid(anon_uuid: String, user_agent: String!, user_identifier: String): AnonUuidUserDetails
    segment_options: SegmentOptions
    subscription_plans: [SubscriptionPlan!]!
    html_fields: [HtmlField!]!
    customer_return_orders_by_email(email: String!): [CustomerOrder!]!
  }

  type AppConfig {
    # Placeholder - implement based on Rails AppConfigType
    id: ID!
  }

  type Entity {
    business_profile: BusinessProfile
  }

  type AnonUuidUserDetails {
    # Placeholder - implement based on Rails AnonUuidUserDetailsType
    id: ID!
  }

  type SegmentOptions {
    churn_bucket_options: JSON!
  }

  type SubscriptionPlan {
    # Placeholder - implement based on Rails SubscriptionPlanType
    id: ID!
    monthly_cost_cents: Int
    is_usable: Boolean!
    is_visible: Boolean!
  }

  type HtmlField {
    # Placeholder - implement based on Rails HtmlFieldType
    id: ID!
  }

  type CustomerOrder {
    # Placeholder - implement based on Rails CustomerOrderType
    id: ID!
  }

  scalar JSON
`;

