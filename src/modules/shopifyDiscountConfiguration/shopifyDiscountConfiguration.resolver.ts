import { GraphQLContext } from '../index';

export const shopifyDiscountConfigurationResolvers = {
  Query: {
    shopifyDiscountConfiguration: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscountConfiguration.getById(args.id);
    },
    shopifyDiscountConfigurations: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscountConfiguration.list();
    },
    shopifyDiscountConfigurationsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyDiscountConfiguration.getByBusinessProfileId(args.businessProfileId);
    },
  },
  ShopifyDiscountConfiguration: {
    id: (parent: any) => parent.id,
    businessProfileId: (parent: any) => parent.businessProfileId,
    amountCents: (parent: any) => parent.amountCents,
    amount: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyDiscountConfiguration.amount(parent.id);
    },
    percent: (parent: any) => parent.percent,
    startsAt: (parent: any) => parent.startsAt.toISOString(),
    endsAt: (parent: any) => parent.endsAt.toISOString(),
    rewardCodePrefix: (parent: any) => parent.rewardCodePrefix,
    willBeAirdropped: (parent: any) => parent.willBeAirdropped,
    extendDiscountDays: (parent: any) => parent.extendDiscountDays,
    shopifyObjectType: (parent: any) => parent.shopifyObjectType,
    shopifyObjectId: (parent: any) => parent.shopifyObjectId,
    variantIds: (parent: any) => parent.variantIds,
    variant_ids: (parent: any) => {
      if (!parent.variantIds) return [];
      if (Array.isArray(parent.variantIds)) return parent.variantIds;
      return [];
    },
    combinesWith: (parent: any) => parent.combinesWith,
    combines_with: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyDiscountConfiguration.combinesWith(parent.id);
    },
    minimumPurchaseRequirements: (parent: any) => parent.minimumPurchaseRequirements,
    minimum_purchase_requirements: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyDiscountConfiguration.minimumPurchaseRequirements(parent.id);
    },
    integrationCustomerSegments: (parent: any) => parent.integrationCustomerSegments,
    integration_customer_segments: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: [Types::IntegrationCustomerSegmentType]
      const segments = (parent.integrationCustomerSegments as any) || [];
      return segments.map((seg: any) => ({
        integration_id: seg.integration_id || seg.integrationId,
        processing_status: seg.processing_status || 'PROCESSED', // TODO: Implement processing_status logic
        title: seg.title,
        type: seg.type?.toUpperCase() || null,
      }));
    },
    configurationForType: (parent: any) => parent.configurationForType,
    configuration_for_type: (parent: any) => parent.configurationForType,
    configurationForId: (parent: any) => parent.configurationForId,
    configuration_for_id: (parent: any) => parent.configurationForId,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    shopifyObject: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: Types::ShopifyObjectType (union of ShopifyProduct | ShopifyCollection)
      if (!parent.shopifyObjectType || !parent.shopifyObjectId) return null;

      if (parent.shopifyObjectType === 'ShopifyProduct') {
        return context.services.shopifyProduct.getByShopifyId(parent.shopifyObjectId);
      }

      if (parent.shopifyObjectType === 'ShopifyCollection') {
        return context.services.shopifyCollection.getByShopifyId(parent.shopifyObjectId);
      }

      return null;
    },
    configurationFor: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: polymorphic configuration_for
      // TODO: Implement based on configurationForType when WalletCard type is available
      // For now, return the ID as a string placeholder
      return parent.configurationForId || null;
    },
  },
  ShopifyObject: {
    __resolveType(obj: any) {
      if (obj.shopifyId && obj.title) {
        // Check if it's a product or collection based on available fields
        if ('bodyHtml' in obj || 'variants' in obj) {
          return 'ShopifyProduct';
        }
        if ('collectionType' in obj || 'productIds' in obj) {
          return 'ShopifyCollection';
        }
      }
      return null;
    },
  },
};

