import { GraphQLContext } from '../index';

export const shopifyUpsellVariantRuleResolvers = {
  Query: {
    shopifyUpsellVariantRule: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellVariantRule.getById(args.id);
    },
    shopifyUpsellVariantRules: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellVariantRule.list();
    },
    shopifyUpsellVariantRulesByShopifyStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellVariantRule.getByShopifyStoreId(args.shopifyStoreId);
    },
    shopifyUpsellVariantRulesByVariant: async (
      _parent: any,
      args: { shopifyUpsellProductVariantId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellVariantRule.getByShopifyUpsellProductVariantId(args.shopifyUpsellProductVariantId);
    },
  },
  ShopifyUpsellVariantRule: {
    id: (parent: any) => parent.id,
    shopifyUpsellProductVariantId: (parent: any) => parent.shopifyUpsellProductVariantId,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    ruleType: (parent: any) => parent.ruleType,
    name: (parent: any) => parent.name,
    metric: (parent: any) => parent.metric,
    value: (parent: any) => parent.value,
    operator: (parent: any) => parent.operator,
    uuid: (parent: any) => parent.uuid,
    priority: (parent: any) => parent.priority,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyUpsellProductVariant: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyUpsellProductVariant.loadById(parent.shopifyUpsellProductVariantId);
    },
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    checkRule: async (
      parent: any,
      args: { cart: any; shopifyUserId?: string },
      context: GraphQLContext
    ) => {
      const shopifyUser = args.shopifyUserId
        ? await context.services.shopifyUser.getById(args.shopifyUserId)
        : undefined;
      return context.services.shopifyUpsellVariantRule.checkRule(parent, {
        cart: args.cart,
        shopifyUser,
      });
    },
  },
  Query: {
    checkVariantRule: async (
      _parent: any,
      args: { shopifyUpsellVariantRuleId: string; cart: any; shopifyUserId?: string },
      context: GraphQLContext
    ) => {
      const rule = await context.services.shopifyUpsellVariantRule.getById(args.shopifyUpsellVariantRuleId);
      const shopifyUser = args.shopifyUserId
        ? await context.services.shopifyUser.getById(args.shopifyUserId)
        : undefined;
      return context.services.shopifyUpsellVariantRule.checkRule(rule, {
        cart: args.cart,
        shopifyUser,
      });
    },
  },
};

