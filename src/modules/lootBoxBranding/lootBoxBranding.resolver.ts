import { GraphQLContext } from '../index';

export const lootBoxBrandingResolvers = {
  Query: {
    lootBoxBranding: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.lootBoxBranding.getById(args.id);
    },
    lootBoxBrandings: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.lootBoxBranding.list();
    },
    lootBoxBrandingsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.lootBoxBranding.getByBusinessProfileId(args.businessProfileId);
    },
  },
  LootBoxBranding: {
    id: (parent: any) => parent.id,
    businessProfileId: (parent: any) => parent.businessProfileId,
    primaryColor: (parent: any) => parent.primaryColor,
    borderColor: (parent: any) => parent.borderColor,
    bodyTextColor: (parent: any) => parent.bodyTextColor,
    headerTextColor: (parent: any) => parent.headerTextColor,
    dividerColor: (parent: any) => parent.dividerColor,
    buttonColor: (parent: any) => parent.buttonColor,
    buttonTextColor: (parent: any) => parent.buttonTextColor,
    buttonHoverColor: (parent: any) => parent.buttonHoverColor,
    buttonTextHoverColor: (parent: any) => parent.buttonTextHoverColor,
    buttonBorderColor: (parent: any) => parent.buttonBorderColor,
    buttonBorderHoverColor: (parent: any) => parent.buttonBorderHoverColor,
    headerFontFamilyName: (parent: any) => parent.headerFontFamilyName,
    headerFontFamilySrc: (parent: any) => parent.headerFontFamilySrc,
    bodyFontFamilyName: (parent: any) => parent.bodyFontFamilyName,
    bodyFontFamilySrc: (parent: any) => parent.bodyFontFamilySrc,
    fallbackFontFamily: (parent: any) => parent.fallbackFontFamily,
    headerTextFontSize: (parent: any) => parent.headerTextFontSize,
    headerTextFontWeight: (parent: any) => parent.headerTextFontWeight,
    headerTextTransform: (parent: any) => parent.headerTextTransform,
    bodyTextFontSize: (parent: any) => parent.bodyTextFontSize,
    bodyTextFontWeight: (parent: any) => parent.bodyTextFontWeight,
    bodyTextTransform: (parent: any) => parent.bodyTextTransform,
    buttonTextFontSize: (parent: any) => parent.buttonTextFontSize,
    buttonTextFontWeight: (parent: any) => parent.buttonTextFontWeight,
    buttonTextTransform: (parent: any) => parent.buttonTextTransform,
    checkBoxColor: (parent: any) => parent.checkBoxColor,
    borderWidth: (parent: any) => parent.borderWidth,
    buttonBorderWidth: (parent: any) => parent.buttonBorderWidth,
    buttonBorderRadius: (parent: any) => parent.buttonBorderRadius,
    borderRadius: (parent: any) => parent.borderRadius,
    secondaryColor: (parent: any) => parent.secondaryColor,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.businessProfileId) return null;
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
  },
};

