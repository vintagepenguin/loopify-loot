import { FastifyInstance, FastifyRequest } from 'fastify';
import { BusinessProfileLoader } from './businessProfile/businessProfile.loader';
import { businessProfileResolvers } from './businessProfile/businessProfile.resolver';
import { businessProfileTypeDefs } from './businessProfile/businessProfile.schema';
import { BusinessProfileService } from './businessProfile/businessProfile.service';
import { BusinessRelationLoader } from './businessRelation/businessRelation.loader';
import { businessRelationResolvers } from './businessRelation/businessRelation.resolver';
import { businessRelationTypeDefs } from './businessRelation/businessRelation.schema';
import { BusinessRelationService } from './businessRelation/businessRelation.service';
import { CombinedDiscountEventLoader } from './combinedDiscountEvent/combinedDiscountEvent.loader';
import { combinedDiscountEventResolvers } from './combinedDiscountEvent/combinedDiscountEvent.resolver';
import { combinedDiscountEventTypeDefs } from './combinedDiscountEvent/combinedDiscountEvent.schema';
import { CombinedDiscountEventService } from './combinedDiscountEvent/combinedDiscountEvent.service';
import { DiscountLoader } from './discount/discount.loader';
import { discountResolvers } from './discount/discount.resolver';
import { discountTypeDefs } from './discount/discount.schema';
import { DiscountService } from './discount/discount.service';
import { DiscountUserLoader } from './discountUser/discountUser.loader';
import { discountUserResolvers } from './discountUser/discountUser.resolver';
import { discountUserTypeDefs } from './discountUser/discountUser.schema';
import { DiscountUserService } from './discountUser/discountUser.service';
import { GeneralBrandingLoader } from './generalBranding/generalBranding.loader';
import { generalBrandingResolvers } from './generalBranding/generalBranding.resolver';
import { generalBrandingTypeDefs } from './generalBranding/generalBranding.schema';
import { GeneralBrandingService } from './generalBranding/generalBranding.service';
import { HistoricalShopifyOrderLoader } from './historicalShopifyOrder/historicalShopifyOrder.loader';
import { historicalShopifyOrderResolvers } from './historicalShopifyOrder/historicalShopifyOrder.resolver';
import { historicalShopifyOrderTypeDefs } from './historicalShopifyOrder/historicalShopifyOrder.schema';
import { HistoricalShopifyOrderService } from './historicalShopifyOrder/historicalShopifyOrder.service';
import { LootBoxBrandingLoader } from './lootBoxBranding/lootBoxBranding.loader';
import { lootBoxBrandingResolvers } from './lootBoxBranding/lootBoxBranding.resolver';
import { lootBoxBrandingTypeDefs } from './lootBoxBranding/lootBoxBranding.schema';
import { LootBoxBrandingService } from './lootBoxBranding/lootBoxBranding.service';
import { moneyResolvers } from './money/money.resolver';
import { moneyTypeDefs } from './money/money.schema';
import { rootResolvers } from './root/root.resolver';
import { rootTypeDefs } from './root/root.schema';
import { discountCombinesWithResolvers } from './discount/discountCombinesWith.resolver';
import { discountCombinesWithTypeDefs } from './discount/discountCombinesWith.schema';
import { discountMinimumPurchaseRequirementsResolvers } from './discount/discountMinimumPurchaseRequirements.resolver';
import { discountMinimumPurchaseRequirementsTypeDefs } from './discount/discountMinimumPurchaseRequirements.schema';
import { specificDiscountResolvers } from './discount/specificDiscount.resolver';
import { specificDiscountTypeDefs } from './discount/specificDiscount.schema';
import { shopifySubProductResolvers } from './shopifySubProduct/shopifySubProduct.resolver';
import { shopifySubProductTypeDefs } from './shopifySubProduct/shopifySubProduct.schema';
import { OrderLoader } from './order/order.loader';
import { orderResolvers } from './order/order.resolver';
import { orderTypeDefs } from './order/order.schema';
import { OrderService } from './order/order.service';
import { OrderDiscountUserLoader } from './orderDiscountUser/orderDiscountUser.loader';
import { orderDiscountUserResolvers } from './orderDiscountUser/orderDiscountUser.resolver';
import { orderDiscountUserTypeDefs } from './orderDiscountUser/orderDiscountUser.schema';
import { OrderDiscountUserService } from './orderDiscountUser/orderDiscountUser.service';
import { OrderProductLoader } from './orderProduct/orderProduct.loader';
import { orderProductResolvers } from './orderProduct/orderProduct.resolver';
import { orderProductTypeDefs } from './orderProduct/orderProduct.schema';
import { OrderProductService } from './orderProduct/orderProduct.service';
import { SendgridDomainAuthenticationLoader } from './sendgridDomainAuthentication/sendgridDomainAuthentication.loader';
import { sendgridDomainAuthenticationResolvers } from './sendgridDomainAuthentication/sendgridDomainAuthentication.resolver';
import { sendgridDomainAuthenticationTypeDefs } from './sendgridDomainAuthentication/sendgridDomainAuthentication.schema';
import { SendgridDomainAuthenticationService } from './sendgridDomainAuthentication/sendgridDomainAuthentication.service';
import { ShopifyCollectionLoader } from './shopifyCollection/shopifyCollection.loader';
import { shopifyCollectionResolvers } from './shopifyCollection/shopifyCollection.resolver';
import { shopifyCollectionTypeDefs } from './shopifyCollection/shopifyCollection.schema';
import { ShopifyCollectionService } from './shopifyCollection/shopifyCollection.service';
import { ShopifyCollectionsProductLoader } from './shopifyCollectionsProduct/shopifyCollectionsProduct.loader';
import { shopifyCollectionsProductResolvers } from './shopifyCollectionsProduct/shopifyCollectionsProduct.resolver';
import { shopifyCollectionsProductTypeDefs } from './shopifyCollectionsProduct/shopifyCollectionsProduct.schema';
import { ShopifyCollectionsProductService } from './shopifyCollectionsProduct/shopifyCollectionsProduct.service';
import { ShopifyDiscountLoader } from './shopifyDiscount/shopifyDiscount.loader';
import { shopifyDiscountResolvers } from './shopifyDiscount/shopifyDiscount.resolver';
import { shopifyDiscountTypeDefs } from './shopifyDiscount/shopifyDiscount.schema';
import { ShopifyDiscountService } from './shopifyDiscount/shopifyDiscount.service';
import { ShopifyDiscountConfigurationLoader } from './shopifyDiscountConfiguration/shopifyDiscountConfiguration.loader';
import { shopifyDiscountConfigurationResolvers } from './shopifyDiscountConfiguration/shopifyDiscountConfiguration.resolver';
import { shopifyDiscountConfigurationTypeDefs } from './shopifyDiscountConfiguration/shopifyDiscountConfiguration.schema';
import { ShopifyDiscountConfigurationService } from './shopifyDiscountConfiguration/shopifyDiscountConfiguration.service';
import { ShopifyOrderLoader } from './shopifyOrder/shopifyOrder.loader';
import { shopifyOrderResolvers } from './shopifyOrder/shopifyOrder.resolver';
import { shopifyOrderTypeDefs } from './shopifyOrder/shopifyOrder.schema';
import { ShopifyOrderService } from './shopifyOrder/shopifyOrder.service';
import { ShopifyProductLoader } from './shopifyProduct/shopifyProduct.loader';
import { shopifyProductResolvers } from './shopifyProduct/shopifyProduct.resolver';
import { shopifyProductTypeDefs } from './shopifyProduct/shopifyProduct.schema';
import { ShopifyProductService } from './shopifyProduct/shopifyProduct.service';
import { ShopifyProductViewLoader } from './shopifyProductView/shopifyProductView.loader';
import { shopifyProductViewResolvers } from './shopifyProductView/shopifyProductView.resolver';
import { shopifyProductViewTypeDefs } from './shopifyProductView/shopifyProductView.schema';
import { ShopifyProductViewService } from './shopifyProductView/shopifyProductView.service';
import { ShopifySessionLoader } from './shopifySession/shopifySession.loader';
import { shopifySessionResolvers } from './shopifySession/shopifySession.resolver';
import { shopifySessionTypeDefs } from './shopifySession/shopifySession.schema';
import { ShopifySessionService } from './shopifySession/shopifySession.service';
import { ShopifyStoreLoader } from './shopifyStore/shopifyStore.loader';
import { shopifyStoreResolvers } from './shopifyStore/shopifyStore.resolver';
import { shopifyStoreTypeDefs } from './shopifyStore/shopifyStore.schema';
import { ShopifyStoreService } from './shopifyStore/shopifyStore.service';
import { ShopifyUpsellProductLoader } from './shopifyUpsellProduct/shopifyUpsellProduct.loader';
import { shopifyUpsellProductResolvers } from './shopifyUpsellProduct/shopifyUpsellProduct.resolver';
import { shopifyUpsellProductTypeDefs } from './shopifyUpsellProduct/shopifyUpsellProduct.schema';
import { ShopifyUpsellProductService } from './shopifyUpsellProduct/shopifyUpsellProduct.service';
import { ShopifyUpsellProductVariantLoader } from './shopifyUpsellProductVariant/shopifyUpsellProductVariant.loader';
import { shopifyUpsellProductVariantResolvers } from './shopifyUpsellProductVariant/shopifyUpsellProductVariant.resolver';
import { shopifyUpsellProductVariantTypeDefs } from './shopifyUpsellProductVariant/shopifyUpsellProductVariant.schema';
import { ShopifyUpsellProductVariantService } from './shopifyUpsellProductVariant/shopifyUpsellProductVariant.service';
import { ShopifyUpsellVariantRuleLoader } from './shopifyUpsellVariantRule/shopifyUpsellVariantRule.loader';
import { shopifyUpsellVariantRuleResolvers } from './shopifyUpsellVariantRule/shopifyUpsellVariantRule.resolver';
import { shopifyUpsellVariantRuleTypeDefs } from './shopifyUpsellVariantRule/shopifyUpsellVariantRule.schema';
import { ShopifyUpsellVariantRuleService } from './shopifyUpsellVariantRule/shopifyUpsellVariantRule.service';
import { ShopifyUserLoader } from './shopifyUser/shopifyUser.loader';
import { shopifyUserResolvers } from './shopifyUser/shopifyUser.resolver';
import { shopifyUserTypeDefs } from './shopifyUser/shopifyUser.schema';
import { ShopifyUserService } from './shopifyUser/shopifyUser.service';
import { ShopifyWebhookLoader } from './shopifyWebhook/shopifyWebhook.loader';
import { shopifyWebhookResolvers } from './shopifyWebhook/shopifyWebhook.resolver';
import { shopifyWebhookTypeDefs } from './shopifyWebhook/shopifyWebhook.schema';
import { ShopifyWebhookService } from './shopifyWebhook/shopifyWebhook.service';
import { StripeTokenLoader } from './stripeToken/stripeToken.loader';
import { stripeTokenResolvers } from './stripeToken/stripeToken.resolver';
import { stripeTokenTypeDefs } from './stripeToken/stripeToken.schema';
import { StripeTokenService } from './stripeToken/stripeToken.service';
import { UserLoader } from './user/user.loader';
import { userResolvers } from './user/user.resolver';
import { userTypeDefs } from './user/user.schema';
import { UserService } from './user/user.service';
import { ViewOnlyUserLoader } from './viewOnlyUser/viewOnlyUser.loader';
import { viewOnlyUserResolvers } from './viewOnlyUser/viewOnlyUser.resolver';
import { viewOnlyUserTypeDefs } from './viewOnlyUser/viewOnlyUser.schema';
import { ViewOnlyUserService } from './viewOnlyUser/viewOnlyUser.service';

export type GraphQLContext = {
  fastify: FastifyInstance;
  request: FastifyRequest;
  services: {
    businessProfile: BusinessProfileService;
    businessRelation: BusinessRelationService;
    combinedDiscountEvent: CombinedDiscountEventService;
    discount: DiscountService;
    discountUser: DiscountUserService;
    generalBranding: GeneralBrandingService;
    historicalShopifyOrder: HistoricalShopifyOrderService;
    lootBoxBranding: LootBoxBrandingService;
    order: OrderService;
    orderDiscountUser: OrderDiscountUserService;
    orderProduct: OrderProductService;
    sendgridDomainAuthentication: SendgridDomainAuthenticationService;
    shopifyCollection: ShopifyCollectionService;
    shopifyCollectionsProduct: ShopifyCollectionsProductService;
    shopifyDiscount: ShopifyDiscountService;
    shopifyDiscountConfiguration: ShopifyDiscountConfigurationService;
    shopifyOrder: ShopifyOrderService;
    shopifyProduct: ShopifyProductService;
    shopifyProductView: ShopifyProductViewService;
    shopifySession: ShopifySessionService;
    shopifyStore: ShopifyStoreService;
    shopifyUpsellProduct: ShopifyUpsellProductService;
    shopifyUpsellProductVariant: ShopifyUpsellProductVariantService;
    shopifyUpsellVariantRule: ShopifyUpsellVariantRuleService;
    shopifyUser: ShopifyUserService;
    shopifyWebhook: ShopifyWebhookService;
    stripeToken: StripeTokenService;
    user: UserService;
    viewOnlyUser: ViewOnlyUserService;
  };
  loaders: {
    businessProfile: BusinessProfileLoader;
    businessRelation: BusinessRelationLoader;
    combinedDiscountEvent: CombinedDiscountEventLoader;
    discount: DiscountLoader;
    discountUser: DiscountUserLoader;
    generalBranding: GeneralBrandingLoader;
    historicalShopifyOrder: HistoricalShopifyOrderLoader;
    lootBoxBranding: LootBoxBrandingLoader;
    order: OrderLoader;
    orderDiscountUser: OrderDiscountUserLoader;
    orderProduct: OrderProductLoader;
    sendgridDomainAuthentication: SendgridDomainAuthenticationLoader;
    shopifyCollection: ShopifyCollectionLoader;
    shopifyCollectionsProduct: ShopifyCollectionsProductLoader;
    shopifyDiscount: ShopifyDiscountLoader;
    shopifyDiscountConfiguration: ShopifyDiscountConfigurationLoader;
    shopifyOrder: ShopifyOrderLoader;
    shopifyProduct: ShopifyProductLoader;
    shopifyProductView: ShopifyProductViewLoader;
    shopifySession: ShopifySessionLoader;
    shopifyStore: ShopifyStoreLoader;
    shopifyUpsellProduct: ShopifyUpsellProductLoader;
    shopifyUpsellProductVariant: ShopifyUpsellProductVariantLoader;
    shopifyUpsellVariantRule: ShopifyUpsellVariantRuleLoader;
    shopifyUser: ShopifyUserLoader;
    shopifyWebhook: ShopifyWebhookLoader;
    stripeToken: StripeTokenLoader;
    user: UserLoader;
    viewOnlyUser: ViewOnlyUserLoader;
  };
};

export const createContext = (fastify: FastifyInstance, request: FastifyRequest): GraphQLContext => {
  const services = {
    businessProfile: new BusinessProfileService(fastify),
    businessRelation: new BusinessRelationService(fastify),
    combinedDiscountEvent: new CombinedDiscountEventService(fastify),
    discount: new DiscountService(fastify),
    discountUser: new DiscountUserService(fastify),
    generalBranding: new GeneralBrandingService(fastify),
    historicalShopifyOrder: new HistoricalShopifyOrderService(fastify),
    lootBoxBranding: new LootBoxBrandingService(fastify),
    order: new OrderService(fastify),
    orderDiscountUser: new OrderDiscountUserService(fastify),
    orderProduct: new OrderProductService(fastify),
    sendgridDomainAuthentication: new SendgridDomainAuthenticationService(fastify),
    shopifyCollection: new ShopifyCollectionService(fastify),
    shopifyCollectionsProduct: new ShopifyCollectionsProductService(fastify),
    shopifyDiscount: new ShopifyDiscountService(fastify),
    shopifyDiscountConfiguration: new ShopifyDiscountConfigurationService(fastify),
    shopifyOrder: new ShopifyOrderService(fastify),
    shopifyProduct: new ShopifyProductService(fastify),
    shopifyProductView: new ShopifyProductViewService(fastify),
    shopifySession: new ShopifySessionService(fastify),
    shopifyStore: new ShopifyStoreService(fastify),
    shopifyUpsellProduct: new ShopifyUpsellProductService(fastify),
    shopifyUpsellProductVariant: new ShopifyUpsellProductVariantService(fastify),
    shopifyUpsellVariantRule: new ShopifyUpsellVariantRuleService(fastify),
    shopifyUser: new ShopifyUserService(fastify),
    shopifyWebhook: new ShopifyWebhookService(fastify),
    stripeToken: new StripeTokenService(fastify),
    user: new UserService(fastify),
    viewOnlyUser: new ViewOnlyUserService(fastify)
  };

  const loaders = {
    businessProfile: new BusinessProfileLoader(fastify),
    businessRelation: new BusinessRelationLoader(fastify),
    combinedDiscountEvent: new CombinedDiscountEventLoader(fastify),
    discount: new DiscountLoader(fastify),
    discountUser: new DiscountUserLoader(fastify),
    generalBranding: new GeneralBrandingLoader(fastify),
    historicalShopifyOrder: new HistoricalShopifyOrderLoader(fastify),
    lootBoxBranding: new LootBoxBrandingLoader(fastify),
    order: new OrderLoader(fastify),
    orderDiscountUser: new OrderDiscountUserLoader(fastify),
    orderProduct: new OrderProductLoader(fastify),
    sendgridDomainAuthentication: new SendgridDomainAuthenticationLoader(fastify),
    shopifyCollection: new ShopifyCollectionLoader(fastify),
    shopifyCollectionsProduct: new ShopifyCollectionsProductLoader(fastify),
    shopifyDiscount: new ShopifyDiscountLoader(fastify),
    shopifyDiscountConfiguration: new ShopifyDiscountConfigurationLoader(fastify),
    shopifyOrder: new ShopifyOrderLoader(fastify),
    shopifyProduct: new ShopifyProductLoader(fastify),
    shopifyProductView: new ShopifyProductViewLoader(fastify),
    shopifySession: new ShopifySessionLoader(fastify),
    shopifyStore: new ShopifyStoreLoader(fastify),
    shopifyUpsellProduct: new ShopifyUpsellProductLoader(fastify),
    shopifyUpsellProductVariant: new ShopifyUpsellProductVariantLoader(fastify),
    shopifyUpsellVariantRule: new ShopifyUpsellVariantRuleLoader(fastify),
    shopifyUser: new ShopifyUserLoader(fastify),
    shopifyWebhook: new ShopifyWebhookLoader(fastify),
    stripeToken: new StripeTokenLoader(fastify),
    user: new UserLoader(fastify),
    viewOnlyUser: new ViewOnlyUserLoader(fastify)
  };

  return { fastify, request, services, loaders };
};

const queryRoot = /* GraphQL */ `
  type Query {
    """
    Health check query
    """
    hello: String!
    
    """
    Server status information
    """
    status: Status!
  }

  type Mutation {
    """
    Base mutation type - extended by modules
    """
    _empty: String
  }

  type Status {
    version: String!
    uptime: Float!
    timestamp: String!
  }
`;

export const typeDefs = [
  queryRoot,
  rootTypeDefs,
  moneyTypeDefs,
  discountCombinesWithTypeDefs,
  discountMinimumPurchaseRequirementsTypeDefs,
  specificDiscountTypeDefs,
  shopifySubProductTypeDefs,
  businessProfileTypeDefs,
  businessRelationTypeDefs,
  combinedDiscountEventTypeDefs,
  discountTypeDefs,
  discountUserTypeDefs,
  generalBrandingTypeDefs,
  historicalShopifyOrderTypeDefs,
  lootBoxBrandingTypeDefs,
  orderTypeDefs,
  orderDiscountUserTypeDefs,
  orderProductTypeDefs,
  sendgridDomainAuthenticationTypeDefs,
  shopifyCollectionTypeDefs,
  shopifyCollectionsProductTypeDefs,
    shopifyDiscountTypeDefs,
    shopifyDiscountConfigurationTypeDefs,
    shopifyOrderTypeDefs,
  shopifyProductTypeDefs,
  shopifyProductViewTypeDefs,
  shopifySessionTypeDefs,
  shopifyStoreTypeDefs,
  shopifyUpsellProductTypeDefs,
  shopifyUpsellProductVariantTypeDefs,
  shopifyUpsellVariantRuleTypeDefs,
  shopifyUserTypeDefs,
  shopifyWebhookTypeDefs,
  stripeTokenTypeDefs,
  userTypeDefs,
  viewOnlyUserTypeDefs
];

export const resolvers = [
  {
    Query: {
      hello: () => 'Hello from Loopify Loot! 🚀',
      status: () => ({
        version: '1.0.0',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      }),
    },
  },
  rootResolvers,
  moneyResolvers,
  discountCombinesWithResolvers,
  discountMinimumPurchaseRequirementsResolvers,
  specificDiscountResolvers,
  shopifySubProductResolvers,
  businessProfileResolvers,
  businessRelationResolvers,
  combinedDiscountEventResolvers,
  discountResolvers,
  discountUserResolvers,
  generalBrandingResolvers,
  historicalShopifyOrderResolvers,
  lootBoxBrandingResolvers,
  orderResolvers,
  orderDiscountUserResolvers,
  orderProductResolvers,
  sendgridDomainAuthenticationResolvers,
  shopifyCollectionResolvers,
  shopifyCollectionsProductResolvers,
    shopifyDiscountResolvers,
    shopifyDiscountConfigurationResolvers,
    shopifyOrderResolvers,
  shopifyProductResolvers,
  shopifyProductViewResolvers,
  shopifySessionResolvers,
  shopifyStoreResolvers,
  shopifyUpsellProductResolvers,
  shopifyUpsellProductVariantResolvers,
  shopifyUpsellVariantRuleResolvers,
  shopifyUserResolvers,
  shopifyWebhookResolvers,
  stripeTokenResolvers,
  userResolvers,
  viewOnlyUserResolvers
];

/**
 * Deep merge resolver objects into a single resolver object.
 * Mercurius expects a single merged resolver object, not an array.
 * 
 * This function handles:
 * - Top-level keys (Query, Mutation, Subscription, type names)
 * - Nested type resolvers (e.g., User, BusinessProfile)
 * - Merging nested objects without overwriting
 */
function mergeResolvers(resolverArray: any[]): any {
  const merged: any = {};

  for (const resolver of resolverArray) {
    if (!resolver || typeof resolver !== 'object') {
      continue;
    }

    for (const [type, fields] of Object.entries(resolver)) {
      if (!merged[type]) {
        merged[type] = {};
      }

      // If fields is an object, merge it deeply
      if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
        Object.assign(merged[type], fields);
      } else {
        // For non-object values, assign directly
        merged[type] = fields;
      }
    }
  }

  return merged;
}

/**
 * Deduplicate GraphQL schema definitions.
 * Removes duplicate scalar definitions and ensures unique type definitions.
 */
function deduplicateSchema(schemaString: string): string {
  const lines = schemaString.split('\n');
  const seen = new Set<string>();
  const deduplicated: string[] = [];
  let inScalarJSON = false;
  let scalarJSONDefined = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Track if we're in a scalar JSON definition block
    if (line === 'scalar JSON') {
      if (!scalarJSONDefined) {
        deduplicated.push(lines[i]);
        scalarJSONDefined = true;
        inScalarJSON = true;
      }
      // Skip duplicate scalar JSON definitions
      continue;
    }
    
    // Reset scalar tracking on empty lines or new definitions
    if (line === '' || line.startsWith('type ') || line.startsWith('extend type ') || 
        line.startsWith('scalar ') || line.startsWith('enum ') || line.startsWith('union ')) {
      inScalarJSON = false;
    }
    
    // Add the line if we're not skipping a duplicate scalar JSON
    if (!inScalarJSON || scalarJSONDefined) {
      deduplicated.push(lines[i]);
    }
  }

  // Remove duplicate consecutive empty lines
  const cleaned = deduplicated.filter((line, index, arr) => {
    if (line.trim() === '' && index > 0 && arr[index - 1].trim() === '') {
      return false;
    }
    return true;
  });

  return cleaned.join('\n');
}

/**
 * Merged typeDefs as a single string for Mercurius.
 * Mercurius expects a single schema string, not an array.
 * Duplicate definitions (like scalar JSON) are removed.
 */
export const mergedTypeDefs = deduplicateSchema(typeDefs.join('\n'));

/**
 * Merged resolvers as a single object for Mercurius.
 * Mercurius expects a single merged resolver object, not an array.
 */
export const mergedResolvers = mergeResolvers(resolvers);
