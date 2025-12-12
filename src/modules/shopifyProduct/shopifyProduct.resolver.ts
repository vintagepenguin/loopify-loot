import { GraphQLContext } from '../index';

export const shopifyProductResolvers = {
  Query: {
    shopifyProduct: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.getById(args.id);
    },
    shopifyProducts: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.list();
    },
    shopifyProductsByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.getByShopifyStoreId(args.shopifyStoreId);
    },
  },
  ShopifyProduct: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    shopifyId: (parent: any) => parent.shopifyId,
    title: (parent: any) => parent.title,
    bodyHtml: (parent: any) => parent.bodyHtml,
    handle: (parent: any) => parent.handle,
    status: (parent: any) => parent.status,
    tags: (parent: any) => parent.tags,
    vendor: (parent: any) => parent.vendor,
    images: (parent: any) => parent.images,
    options: (parent: any) => parent.options,
    variants: (parent: any) => parent.variants,
    uuid: (parent: any) => parent.uuid,
    rawData: (parent: any) => parent.rawData,
    inOnlineSalesChannel: (parent: any) => parent.inOnlineSalesChannel,
    metafields: (parent: any) => parent.metafields,
    variantsInventoryQuantities: (parent: any) => parent.variantsInventoryQuantities,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyStoreId) return null;
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    shopifyUpsellProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.getByShopifyProductId(parent.id);
    },
    shopifyCollectionsProducts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyCollectionsProduct.getByShopifyProductId(parent.id);
    },
    shopifyProductViews: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyProductView.getByShopifyProductId(parent.id);
    },
    shopifyGid: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyProduct.shopifyGid(parent);
    },
    image: async (parent: any, args: { variantId?: number }, context: GraphQLContext) => {
      return context.services.shopifyProduct.image(parent, args.variantId);
    },
    price: async (parent: any, args: { variantId?: number }, context: GraphQLContext) => {
      const money = context.services.shopifyProduct.price(parent, args.variantId);
      if (!money) return null;
      return {
        cents: money.cents,
        amount: money.amount,
        currency: money.currency,
      };
    },
    variant: async (parent: any, args: { variantId: number }, context: GraphQLContext) => {
      return context.services.shopifyProduct.variant(parent, args.variantId);
    },
    subProducts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyProduct.subProducts(parent);
    },
    priceFromCountryCode: async (
      parent: any,
      args: { countryCode: string },
      context: GraphQLContext
    ) => {
      const money = await context.services.shopifyProduct.priceFromCountryCode(parent, args.countryCode);
      if (!money) return null;
      return {
        cents: money.cents,
        amount: money.amount,
        currency: money.currency,
      };
    },
    daysOfSupply: async (
      parent: any,
      args: { startDate?: string; endDate?: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.daysOfSupply(
        parent,
        args.startDate ? new Date(args.startDate) : undefined,
        args.endDate ? new Date(args.endDate) : undefined
      );
    },
    weeksOfSupply: async (
      parent: any,
      args: { startDate?: string; endDate?: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.weeksOfSupply(
        parent,
        args.startDate ? new Date(args.startDate) : undefined,
        args.endDate ? new Date(args.endDate) : undefined
      );
    },
    monthsOfSupply: async (
      parent: any,
      args: { startDate?: string; endDate?: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.monthsOfSupply(
        parent,
        args.startDate ? new Date(args.startDate) : undefined,
        args.endDate ? new Date(args.endDate) : undefined
      );
    },
    inventoryRunOutDate: async (
      parent: any,
      args: { startDate?: string; endDate?: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.inventoryRunOutDate(
        parent,
        args.startDate ? new Date(args.startDate) : undefined,
        args.endDate ? new Date(args.endDate) : undefined
      );
    },
    excessInventoryQuantities: async (
      parent: any,
      args: { startDate: string; endDate: string; targetDaysOfInventory: number },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.excessInventoryQuantities(
        parent,
        new Date(args.startDate),
        new Date(args.endDate),
        args.targetDaysOfInventory
      );
    },
  },
  Query: {
    shopifyProductByShopifyId: async (
      _parent: any,
      args: { shopifyId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyProduct.getByShopifyId(args.shopifyId);
    },
  },
  Mutation: {
    syncProductWithShopify: async (
      _parent: any,
      args: { shopifyProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyProduct.getById(args.shopifyProductId);
      await context.services.shopifyProduct.syncWithShopifyGraphql(product);
      return true;
    },
    checkOnlineSalesChannels: async (
      _parent: any,
      args: { shopifyProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyProduct.getById(args.shopifyProductId);
      await context.services.shopifyProduct.checkOnlineSalesChannels(product);
      return true;
    },
    publishToOnlineSalesChannel: async (
      _parent: any,
      args: { shopifyProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyProduct.getById(args.shopifyProductId);
      await context.services.shopifyProduct.publishToOnlineSalesChannel(product);
      return true;
    },
    updateVariantsInventoryQuantities: async (
      _parent: any,
      args: { shopifyProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyProduct.getById(args.shopifyProductId);
      await context.services.shopifyProduct.updateVariantsInventoryQuantities(product);
      return true;
    },
  },
};

