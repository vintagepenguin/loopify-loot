import { GraphQLContext } from '../index';

export const orderResolvers = {
  Query: {
    order: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.order.getById(args.id);
    },
    orders: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.order.list();
    },
    ordersByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.order.getByBusinessProfileId(args.businessProfileId);
    },
    ordersByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.order.getByUserId(args.userId);
    },
    ordersByEmail: async (
      _parent: any,
      args: { email: string },
      context: GraphQLContext
    ) => {
      return context.services.order.getByEmail(args.email);
    },
    orderByShopifyOrderId: async (
      _parent: any,
      args: { shopifyOrderId: string },
      context: GraphQLContext
    ) => {
      return context.services.order.getByShopifyOrderId(args.shopifyOrderId);
    },
  },
  Order: {
    id: (parent: any) => parent.uuid || parent.id, // Rails: method: :uuid
    shopifyOrderId: (parent: any) => parent.shopifyOrderId,
    userId: (parent: any) => parent.userId,
    businessProfileId: (parent: any) => parent.businessProfileId,
    uuid: (parent: any) => parent.uuid,
    subtotalCents: (parent: any) => parent.subtotalCents,
    totalCents: (parent: any) => parent.totalCents,
    subtotal: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.order.subtotal(parent.id);
    },
    total: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.order.total(parent.id);
    },
    discountAmount: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: Money.from_amount(object.shopify_order.raw_data['total_discounts'].to_f)
      if (!parent.shopifyOrderId) return null;
      const shopifyOrder = await context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
      if (!shopifyOrder?.rawData) return null;
      const totalDiscounts = (shopifyOrder.rawData as any)?.total_discounts;
      if (!totalDiscounts) return null;
      const { Money } = await import('../../utils/money');
      return Money.fromCents(Math.round(Number(totalDiscounts) * 100));
    },
    discount_amount: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as discountAmount
      if (!parent.shopifyOrderId) return null;
      const shopifyOrder = await context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
      if (!shopifyOrder?.rawData) return null;
      const totalDiscounts = (shopifyOrder.rawData as any)?.total_discounts;
      if (!totalDiscounts) return null;
      const { Money } = await import('../../utils/money');
      return Money.fromCents(Math.round(Number(totalDiscounts) * 100));
    },
    orderNumber: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: object.order_generator&.shopify_id
      // Since we removed polymorphic order_generator, we use shopifyOrderId directly
      return parent.shopifyOrderId || null;
    },
    order_number: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as orderNumber
      return parent.shopifyOrderId || null;
    },
    status: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: object.order_generator&.status
      // Rails enum: draft: 0, pending_payment: 1, settling: 2, paid: 3, authorized: 4, partially_paid: 5, pending: 6, refunded: 7, voided: 8, partially_refunded: 9
      if (!parent.shopifyOrderId) return null;
      const shopifyOrder = await context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
      if (!shopifyOrder) return null;
      
      // Map Int status to string enum value
      const statusMap: Record<number, string> = {
        0: 'draft',
        1: 'pending_payment',
        2: 'settling',
        3: 'paid',
        4: 'authorized',
        5: 'partially_paid',
        6: 'pending',
        7: 'refunded',
        8: 'voided',
        9: 'partially_refunded',
      };
      
      return statusMap[shopifyOrder.status] || shopifyOrder.status?.toString() || null;
    },
    shopifyId: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: object.order_generator&.shopify_id
      // Since we removed polymorphic order_generator, we use shopifyOrderId directly
      return parent.shopifyOrderId || null;
    },
    shopify_id: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as shopifyId
      return parent.shopifyOrderId || null;
    },
    staqDiscountUsed: (parent: any) => parent.staqDiscountUsed,
    invoiceId: (parent: any) => parent.invoiceId,
    email: (parent: any) => parent.email,
    emailAddress: (parent: any) => parent.email, // Rails: method: :email
    email_address: (parent: any) => parent.email, // Snake_case version
    orderPlacedAt: (parent: any) => parent.orderPlacedAt.toISOString(),
    order_placed_at: (parent: any) => parent.orderPlacedAt.toISOString(), // Snake_case version
    creditEligible: (parent: any) => parent.creditEligible,
    fulfilled: (parent: any) => parent.fulfilled,
    churnBucket: (parent: any) => parent.churnBucket,
    upsellRevenueCents: (parent: any) => parent.upsellRevenueCents.toString(),
    creditBackPercent: (parent: any) => parent.creditBackPercent,
    upsellCreditAmountCents: (parent: any) => parent.upsellCreditAmountCents,
    usedDiscountIds: (parent: any) => parent.usedDiscountIds,
    purchasedShopifyUpsellVariantId: (parent: any) => parent.purchasedShopifyUpsellVariantId,
    userPurchasedFromLootLink: (parent: any) => parent.userPurchasedFromLootLink,
    boostWasPurchased: (parent: any) => parent.boostWasPurchased,
    boostWasRedeemed: (parent: any) => parent.boostWasRedeemed,
    walletDropWasRedeemed: (parent: any) => parent.walletDropWasRedeemed,
    ignoreForUpsellTakeRate: (parent: any) => parent.ignoreForUpsellTakeRate,
    businessName: (parent: any) => parent.businessName,
    subscriptionProductWasPurchased: (parent: any) => parent.subscriptionProductWasPurchased,
    boostPerksAtTimeOfOrder: (parent: any) => parent.boostPerksAtTimeOfOrder,
    confirmationNumber: (parent: any) => parent.confirmationNumber,
    shippingZipCode: (parent: any) => parent.shippingZipCode,
    freeReturnIncluded: (parent: any) => parent.freeReturnIncluded,
    returnProcessedWithLoot: (parent: any) => parent.returnProcessedWithLoot,
    returnProcessedAt: (parent: any) => parent.returnProcessedAt?.toISOString(),
    returnStarted: (parent: any) => parent.returnStarted,
    firstSubscriptionWasPurchased: (parent: any) => parent.firstSubscriptionWasPurchased,
    secondSubscriptionWasPurchased: (parent: any) => parent.secondSubscriptionWasPurchased,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.userId) return null;
      return context.loaders.user.loadById(parent.userId);
    },
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.discount.getByOrderId(parent.id);
    },
    shopifyOrder: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyOrderId) return null;
      return context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
    },
    orderProducts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.orderProduct.getByOrderId(parent.id);
    },
    shopifySessions: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifySession.getByOrderId(parent.id);
    },
    paginated_shopify_products: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: object.shopify_order&.shopify_products
      if (!parent.shopifyOrderId) return null;
      const shopifyOrder = await context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
      if (!shopifyOrder) return null;
      
      // TODO: Implement proper connection type with pagination
      // For now, return a simple structure
      const products = await context.fastify.prisma.shopifyProduct.findMany({
        where: { shopifyStoreId: shopifyOrder.shopifyStoreId },
        take: 20, // Limit for now
      });
      
      return {
        edges: products.map((product, index) => ({
          node: product,
          cursor: `cursor_${index}`,
        })),
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
          startCursor: null,
          endCursor: null,
        },
      };
    },
    shopify_products: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: alias for paginated_shopify_products
      if (!parent.shopifyOrderId) return null;
      const shopifyOrder = await context.services.shopifyOrder.getByShopifyId(parent.shopifyOrderId);
      if (!shopifyOrder) return null;
      
      const products = await context.fastify.prisma.shopifyProduct.findMany({
        where: { shopifyStoreId: shopifyOrder.shopifyStoreId },
        take: 20,
      });
      
      return {
        edges: products.map((product, index) => ({
          node: product,
          cursor: `cursor_${index}`,
        })),
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
          startCursor: null,
          endCursor: null,
        },
      };
    },
  },
};

