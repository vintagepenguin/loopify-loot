export const lootBoxBrandingTypeDefs = `
  extend type Query {
    lootBoxBranding(id: ID!): LootBoxBranding
    lootBoxBrandings: [LootBoxBranding!]!
    lootBoxBrandingsByBusinessProfile(businessProfileId: ID!): [LootBoxBranding!]!
  }

  type LootBoxBranding {
    id: ID!
    businessProfileId: ID
    primaryColor: String!
    borderColor: String!
    bodyTextColor: String!
    headerTextColor: String!
    dividerColor: String!
    buttonColor: String!
    buttonTextColor: String!
    buttonHoverColor: String!
    buttonTextHoverColor: String!
    buttonBorderColor: String!
    buttonBorderHoverColor: String!
    headerFontFamilyName: String!
    headerFontFamilySrc: String!
    bodyFontFamilyName: String!
    bodyFontFamilySrc: String!
    fallbackFontFamily: String!
    headerTextFontSize: String!
    headerTextFontWeight: String!
    headerTextTransform: String!
    bodyTextFontSize: String!
    bodyTextFontWeight: String!
    bodyTextTransform: String!
    buttonTextFontSize: String!
    buttonTextFontWeight: String!
    buttonTextTransform: String!
    checkBoxColor: String!
    borderWidth: String!
    buttonBorderWidth: String!
    buttonBorderRadius: String!
    borderRadius: String!
    secondaryColor: String!
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile
  }
`;

