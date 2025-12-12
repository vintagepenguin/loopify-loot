// GraphQL schema definitions for ShopifyDiscountConfiguration
// This mirrors the Rails ShopifyDiscountConfiguration model

export const shopifyDiscountConfigurationTypeDefs = `
  extend type Query {
    shopifyDiscountConfiguration(id: ID!): ShopifyDiscountConfiguration
    shopifyDiscountConfigurations: [ShopifyDiscountConfiguration!]!
    shopifyDiscountConfigurationsByBusinessProfile(businessProfileId: ID!): [ShopifyDiscountConfiguration!]!
  }

  type ShopifyDiscountConfiguration {
    id: ID!
    businessProfileId: ID!
    amountCents: Int
    amount: Money
    percent: Int
    startsAt: String!
    endsAt: String!
    rewardCodePrefix: String
    willBeAirdropped: Boolean!
    extendDiscountDays: Int
    shopifyObjectType: String
    shopifyObjectId: String
    variantIds: JSON
    variant_ids: [String!]!
    combinesWith: JSON
    combines_with: DiscountCombinesWith
    minimumPurchaseRequirements: JSON
    minimum_purchase_requirements: DiscountMinimumPurchaseRequirements
    integrationCustomerSegments: JSON
    integration_customer_segments: [IntegrationCustomerSegment!]!
    configurationForType: String
    configuration_for_type: String
    configurationForId: String
    configuration_for_id: String
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile!
    shopifyObject: ShopifyObject
    configurationFor: String  # TODO: Change to ConfigurationFor union when WalletCard type is implemented
  }

  type IntegrationCustomerSegment {
    integration_id: String
    processing_status: AttentiveListProcessingStatusEnum
    title: String
    type: IntegrationCustomerSegmentTypesEnum
  }

  enum AttentiveListProcessingStatusEnum {
    PENDING
    PROCESSING
    PROCESSED
    FAILED
  }

  enum IntegrationCustomerSegmentTypesEnum {
    KLAVIYO_LIST
    KLAVIYO_SEGMENT
    SENDLANE_LIST
    SENDLANE_SEGMENT
    ATTENTIVE_LIST
  }

  union ShopifyObject = ShopifyProduct | ShopifyCollection

  # union ConfigurationFor = WalletCard
  # TODO: Uncomment when WalletCard type is implemented
  # For now, configurationFor returns String (ID) as placeholder

  scalar JSON
`;

