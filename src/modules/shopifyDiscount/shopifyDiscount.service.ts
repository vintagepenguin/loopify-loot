import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { addDays } from '../../utils/dateHelpers';

/**
 * Extract Shopify ID from GID string
 */
function getShopifyIdFromGidString(gidString: string): string {
  return gidString.split('/').pop() || gidString;
}

export class ShopifyDiscountService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const discount = await this.fastify.prisma.shopifyDiscount.findUnique({
      where: { id },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        user: true,
        discount: true,
      },
    });

    if (!discount) {
      throw new NotFoundError('ShopifyDiscount', id);
    }

    return discount;
  }

  async list() {
    return this.fastify.prisma.shopifyDiscount.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyDiscount.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.shopifyDiscount.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByDiscountCode(discountCode: string) {
    const discount = await this.fastify.prisma.shopifyDiscount.findUnique({
      where: { discountCode },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        user: true,
        discount: true,
      },
    });

    if (!discount) {
      throw new NotFoundError('ShopifyDiscount', discountCode);
    }

    return discount;
  }

  /**
   * Get discount code node GID
   * Mirrors Rails: discount_code_node_gid
   */
  discountCodeNodeGid(shopifyDiscount: any): string {
    return `gid://shopify/DiscountCodeNode/${shopifyDiscount.shopifyDiscountCodeId}`;
  }

  /**
   * Get from Shopify API
   * Mirrors Rails: get_from_shopify_api
   */
  async getFromShopifyApi(shopifyDiscount: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyDiscount.shopifyStore);

    const discountCodeNodeGid = this.discountCodeNodeGid(shopifyDiscount);
    const response = await graphqlClient.discounts.queryDiscountByGid(discountCodeNodeGid);

    return response.data?.discountNode || null;
  }

  /**
   * Generate discount code
   * Mirrors Rails: generate_discount_code
   */
  async generateDiscountCode(shopifyDiscount: any, users: any[] = []) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyDiscount.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore?.businessProfile?.installedApp) {
      return null;
    }

    try {
      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

      // Get discount record
      // In Rails: has_one :discount, as: :discount_generator (polymorphic)
      // Since Prisma doesn't support polymorphic relations, we need to find the discount
      // that was created for this shopifyDiscount. The discount should have shopifyDiscountId set.
      // For now, we'll look for a discount with matching businessProfileId and user
      let discount = await this.fastify.prisma.discount.findFirst({
        where: {
          businessProfileId: shopifyStore.businessProfileId,
          userId: shopifyDiscount.userId || undefined,
          shopifyDiscountId: shopifyDiscount.id,
        },
        orderBy: { createdAt: 'desc' },
      });

      // If no discount exists, create one linked to this ShopifyDiscount
      if (!discount) {
        const { randomUUID } = await import('crypto');
        // Try to derive intent from ShopifyDiscount fields
        const amountCents = shopifyDiscount.amountCents || 0;
        const discountType: 'FIXED_AMOUNT' | 'PERCENTAGE' | 'FREE_SHIPPING' =
          shopifyDiscount.discountType === 1
            ? 'PERCENTAGE'
            : shopifyDiscount.discountType === 2
            ? 'FREE_SHIPPING'
            : 'FIXED_AMOUNT';

        discount = await this.fastify.prisma.discount.create({
          data: {
            businessProfileId: shopifyStore.businessProfileId,
            userId: shopifyDiscount.userId || null,
            shopifyDiscountId: shopifyDiscount.id,
            uuid: `disc_${randomUUID()}`,
            discountType,
            amountCents: discountType === 'PERCENTAGE' ? null : amountCents,
            orderPercentage: discountType === 'PERCENTAGE' ? amountCents : null,
            availableAt: new Date(),
            expiresAt: addDays(new Date(), 30),
            combinesWith: { order_discounts: false, product_discounts: false, shipping_discounts: true },
            minimumPurchaseRequirements: {},
          },
        });
      }

      // Create discount in Shopify
      const shopifyResponse = await graphqlClient.discounts.createDiscountInShopify({
        discount,
        users,
      });

      const userErrors =
        shopifyResponse.data?.discountCodeBasicCreate?.userErrors || shopifyResponse.errors || [];
      if (userErrors.length > 0) {
        const message = userErrors[0].message || userErrors[0];
        throw new CriticalError(message);
      }

      // Extract discount code and ID from response
      const codeDiscountNode =
        shopifyResponse.data?.discountCodeBasicCreate?.codeDiscountNode;
      const discountId = codeDiscountNode?.id
        ? getShopifyIdFromGidString(codeDiscountNode.id)
        : null;
      const discountCode =
        codeDiscountNode?.codeDiscount?.codes?.nodes?.[0]?.code || null;

      if (!discountId || !discountCode) {
        throw new CriticalError('Failed to extract discount code from Shopify response');
      }

      // Update ShopifyDiscount
      await this.fastify.prisma.shopifyDiscount.update({
        where: { id: shopifyDiscount.id },
        data: {
          shopifyDiscountCodeId: discountId,
          discountCode,
        },
      });

      // Update Discount
      await this.fastify.prisma.discount.update({
        where: { id: discount.id },
        data: {
          shopifyDiscountId: discountId,
          discountCode,
          createdInShopify: true,
          createdInShopifyAt: new Date(),
          lastSyncedWithShopifyAt: new Date(),
        },
      });

      // Create DiscountUser records
      if (users.length > 0) {
        const discountUserRecords = users.map((user) => ({
          discountId: discount.id,
          userId: user.id,
        }));

        await this.fastify.prisma.discountUser.createMany({
          data: discountUserRecords,
          skipDuplicates: true,
        });
      }

      return await this.getById(shopifyDiscount.id);
    } catch (error: any) {
      if (error.message?.includes('Customer prerequisites exceeded max number')) {
        // Retry with one less user
        if (users.length > 0) {
          return this.generateDiscountCode(shopifyDiscount, users.slice(0, -1));
        }
      }

      this.fastify.log.error(
        {
          error,
          shopifyDiscountId: shopifyDiscount.id,
          shopifyStoreId: shopifyDiscount.shopifyStoreId,
        },
        'Error generating discount code'
      );

      // Try to clean up
      await this.deleteInShopify(shopifyDiscount);
      throw error;
    }
  }

  /**
   * Delete in Shopify
   * Mirrors Rails: delete_in_shopify
   */
  async deleteInShopify(shopifyDiscount: any) {
    if (
      shopifyDiscount.shopifyDiscountCodeId === 'deleted' ||
      shopifyDiscount.deletedInShopify
    ) {
      return;
    }

    try {
      const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
        where: { id: shopifyDiscount.shopifyStoreId },
        include: { businessProfile: true },
      });

      if (!shopifyStore?.businessProfile?.installedApp) {
        return;
      }

      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

      await graphqlClient.discounts.deleteDiscount(shopifyDiscount.shopifyDiscountCodeId);

      await this.fastify.prisma.shopifyDiscount.update({
        where: { id: shopifyDiscount.id },
        data: { deletedInShopify: true },
      });
    } catch (error) {
      this.fastify.log.error(
        { error, shopifyDiscountId: shopifyDiscount.id },
        'Error deleting discount in Shopify'
      );
      // Don't throw - allow deletion to continue
    }
  }

  /**
   * Upsert from Shopify webhook payload (discounts/create or discounts/update)
   */
  async upsertFromWebhook(payload: any, shopifyStoreId: string) {
    const shopifyDiscountCodeId = String(
      payload?.admin_graphql_api_id?.split('/').pop() || payload?.id || ''
    );
    if (!shopifyDiscountCodeId) return null;

    const amountCents =
      payload?.value?.amount != null ? Math.round(Number(payload.value.amount) * 100) : null;
    const discountCode = payload?.code || payload?.title || null;

    const existing = await this.fastify.prisma.shopifyDiscount.findFirst({
      where: { shopifyDiscountCodeId },
    });

    if (existing) {
      return this.fastify.prisma.shopifyDiscount.update({
        where: { id: existing.id },
        data: {
          amountCents: amountCents ?? existing.amountCents,
          discountCode: discountCode ?? existing.discountCode,
          deletedInShopify: false,
        },
      });
    }

    return this.fastify.prisma.shopifyDiscount.create({
      data: {
        shopifyStoreId,
        shopifyDiscountCodeId,
        discountCode,
        amountCents,
        deletedInShopify: false,
      },
    });
  }

  /**
   * Mark deleted from Shopify webhook payload (discounts/delete)
   */
  async markDeletedFromWebhook(payload: any) {
    const shopifyDiscountCodeId = String(
      payload?.admin_graphql_api_id?.split('/').pop() || payload?.id || ''
    );
    if (!shopifyDiscountCodeId) return;
    await this.fastify.prisma.shopifyDiscount.updateMany({
      where: { shopifyDiscountCodeId },
      data: { deletedInShopify: true },
    });
  }

  /**
   * Create unlimited use discount
   * Mirrors Rails: create_unlimited_use_discount_in_shopify
   */
  async createUnlimitedUseDiscount(shopifyDiscount: any, users: any[] = []) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyDiscount.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore?.businessProfile?.installedApp) {
      return null;
    }

    try {
      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

      // Get discount record
      // In Rails: has_one :discount, as: :discount_generator (polymorphic)
      let discount = await this.fastify.prisma.discount.findFirst({
        where: {
          businessProfileId: shopifyStore.businessProfileId,
          userId: shopifyDiscount.userId || undefined,
        },
        orderBy: { createdAt: 'desc' },
      });

      // If no discount exists, we need to create one
      if (!discount) {
        throw new CriticalError('Discount not found. Discount must be created before creating unlimited use discount.');
      }

      const shopifyResponse = await graphqlClient.discounts.createUnlimitedUseDiscount({
        discount,
        users,
      });

      const userErrors =
        shopifyResponse.data?.discountCodeBasicCreate?.userErrors || shopifyResponse.errors || [];
      if (userErrors.length > 0) {
        const message = userErrors[0].message || userErrors[0];
        throw new CriticalError(message);
      }

      const codeDiscountNode =
        shopifyResponse.data?.discountCodeBasicCreate?.codeDiscountNode;
      const discountId = codeDiscountNode?.id
        ? getShopifyIdFromGidString(codeDiscountNode.id)
        : null;
      const discountCode =
        codeDiscountNode?.codeDiscount?.codes?.nodes?.[0]?.code || null;

      if (!discountId || !discountCode) {
        throw new CriticalError('Failed to extract discount code from Shopify response');
      }

      await this.fastify.prisma.shopifyDiscount.update({
        where: { id: shopifyDiscount.id },
        data: {
          shopifyDiscountCodeId: discountId,
          discountCode,
        },
      });

      await this.fastify.prisma.discount.update({
        where: { id: discount.id },
        data: {
          shopifyDiscountId: discountId,
          discountCode,
          createdInShopify: true,
          createdInShopifyAt: new Date(),
          lastSyncedWithShopifyAt: new Date(),
        },
      });

      if (users.length > 0) {
        const discountUserRecords = users.map((user) => ({
          discountId: discount.id,
          userId: user.id,
        }));

        await this.fastify.prisma.discountUser.createMany({
          data: discountUserRecords,
          skipDuplicates: true,
        });
      }

      return await this.getById(shopifyDiscount.id);
    } catch (error: any) {
      if (error.message?.includes('Customer prerequisites exceeded max number')) {
        if (users.length > 0) {
          return this.createUnlimitedUseDiscount(shopifyDiscount, users.slice(0, -1));
        }
      }

      this.fastify.log.error(
        {
          error,
          shopifyDiscountId: shopifyDiscount.id,
        },
        'Error creating unlimited use discount'
      );

      await this.deleteInShopify(shopifyDiscount);
      throw error;
    }
  }
}
