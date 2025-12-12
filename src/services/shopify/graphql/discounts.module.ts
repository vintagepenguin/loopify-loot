/**
 * Shopify GraphQL Discounts Module
 * Mirrors Rails Shopify::Graphql::Discounts
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class DiscountsModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Create discount in Shopify
   * Mirrors Rails: create_discount_in_shopify
   */
  async createDiscountInShopify(params: {
    discount: any;
    users?: any[];
  }) {
    const { discount, users = [] } = params;

    const valueType = discount.discountType;
    const value =
      valueType === 'fixed_amount'
        ? discount.amount / 100
        : discount.orderPercentage / 100;

    if (value <= 0) {
      throw new Error('Discount amount must be positive');
    }

    // Generate code
    const { nanoid } = await import('nanoid');
    const code = `${discount.rewardCodePrefix}-${nanoid(6, '1234567890abcdefghijklmnopqrstuvwxyz').toUpperCase()}`;

    // Get Shopify customer IDs
    const shopifyCustomerId = discount.user?.shopifyUsers?.find(
      (su: any) => su.shopifyStoreId === discount.shopifyStoreId
    )?.shopifyId;

    if (!shopifyCustomerId && users.length === 0) {
      throw new Error('Missing shopify user');
    }

    // Format customer IDs
    const formattedShopifyUserIds =
      users.length > 0
        ? await this.getShopifyUserIdsAndFormat(users)
        : [`gid://shopify/Customer/${shopifyCustomerId}`];

    const query = `
      mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode {
            codeDiscount {
              ... on DiscountCodeBasic {
                title
                codes(first: 10) {
                  nodes {
                    code
                  }
                }
              }
            }
            id
          }
          userErrors {
            field
            code
            message
          }
        }
      }
    `;

    const variables = {
      basicCodeDiscount: {
        title: `${discount.title} ${code}`,
        code,
        startsAt: new Date(discount.startsAt).toISOString(),
        endsAt: new Date(discount.expiresAt).toISOString(),
        customerSelection: {
          all: false,
          customerSegments: {
            add: [],
            remove: [],
          },
          customers: {
            add: formattedShopifyUserIds,
            remove: [],
          },
        },
        customerGets: {
          value: this.valueHash(value, discount),
          items: {
            all: !discount.productType,
            collections: this.collections(discount),
            products: this.products(discount),
          },
        },
        appliesOncePerCustomer: true,
        combinesWith: discount.shopifyFormattedCombinesWith || {
          orderDiscounts: true,
          productDiscounts: true,
          shippingDiscounts: true,
        },
        minimumRequirement: discount.shopifyFormattedMinimumPurchaseRequirements || null,
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Create unlimited use discount
   * Mirrors Rails: create_unlimited_use_discount
   */
  async createUnlimitedUseDiscount(params: { discount: any; users?: any[] }) {
    const { discount, users = [] } = params;

    const valueType = discount.discountType;
    const value =
      valueType === 'fixed_amount'
        ? discount.amount / 100
        : discount.orderPercentage / 100;

    if (value <= 0) {
      throw new Error('Discount amount must be positive');
    }

    const { nanoid } = await import('nanoid');
    const code = `${discount.rewardCodePrefix}-${nanoid(6, '1234567890abcdefghijklmnopqrstuvwxyz').toUpperCase()}`;

    const shopifyCustomerId = discount.user?.shopifyUsers?.find(
      (su: any) => su.shopifyStoreId === discount.shopifyStoreId
    )?.shopifyId;

    if (!shopifyCustomerId && users.length === 0) {
      throw new Error('Missing shopify user');
    }

    const formattedShopifyUserIds =
      users.length > 0
        ? await this.getShopifyUserIdsAndFormat(users)
        : [`gid://shopify/Customer/${shopifyCustomerId}`];

    const query = `
      mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode {
            codeDiscount {
              ... on DiscountCodeBasic {
                title
                codes(first: 10) {
                  nodes {
                    code
                  }
                }
              }
            }
            id
          }
          userErrors {
            field
            code
            message
          }
        }
      }
    `;

    const variables = {
      basicCodeDiscount: {
        title: `${discount.title} ${code}`,
        code,
        startsAt: new Date(discount.startsAt).toISOString(),
        endsAt: new Date(discount.expiresAt).toISOString(),
        customerSelection: {
          all: false,
          customerSegments: {
            add: [],
            remove: [],
          },
          customers: {
            add: formattedShopifyUserIds,
            remove: [],
          },
        },
        customerGets: {
          value: this.valueHash(value, discount),
          items: {
            all: !discount.productType,
            collections: this.collections(discount),
            products: this.products(discount),
          },
        },
        appliesOncePerCustomer: false,
        combinesWith: discount.shopifyFormattedCombinesWith || {
          orderDiscounts: true,
          productDiscounts: true,
          shippingDiscounts: true,
        },
        minimumRequirement: discount.shopifyFormattedMinimumPurchaseRequirements || null,
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Delete discount
   * Mirrors Rails: delete_discount
   */
  async deleteDiscount(discountId: string) {
    const query = `
      mutation discountCodeDelete($id: ID!) {
        discountCodeDelete(id: $id) {
          deletedCodeDiscountId
          userErrors {
            field
            code
            message
          }
        }
      }
    `;

    const variables = {
      id: `gid://shopify/DiscountCodeNode/${discountId}`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Delete automatic discount
   * Mirrors Rails: delete_automatic_discount
   */
  async deleteAutomaticDiscount(discountId: string) {
    const query = `
      mutation discountAutomaticDelete($id: ID!) {
        discountAutomaticDelete(id: $id) {
          deletedAutomaticDiscountId
          userErrors {
            field
            code
            message
          }
        }
      }
    `;

    const variables = {
      id: `gid://shopify/DiscountAutomaticNode/${discountId}`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Create automatic app discount
   * Mirrors Rails: create_automatic_app_discount
   */
  async createAutomaticAppDiscount(params: { functionId: string }) {
    const query = `
      mutation discountAutomaticAppCreate($automaticAppDiscount: DiscountAutomaticAppInput!) {
        discountAutomaticAppCreate(automaticAppDiscount: $automaticAppDiscount) {
          automaticAppDiscount {
            discountId
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const variables = {
      automaticAppDiscount: {
        title: 'Loot Free Shipping Discount',
        functionId: params.functionId,
        startsAt: now.toISOString(),
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: true,
        },
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Get non-combinable discounts
   * Mirrors Rails: get_non_combinable_discounts
   */
  async getNonCombinableDiscounts(params: {
    after?: string;
    shippingDiscounts?: boolean;
    orderDiscounts?: boolean;
    productDiscounts?: boolean;
  }) {
    const {
      after,
      shippingDiscounts = true,
      orderDiscounts = false,
      productDiscounts = false,
    } = params;

    let queryString = '';
    if (shippingDiscounts) {
      queryString += '-combines_with:SHIPPING_DISCOUNTS';
    }
    if (orderDiscounts) {
      queryString += queryString ? ' OR -combines_with:ORDER_DISCOUNTS' : '-combines_with:ORDER_DISCOUNTS';
    }
    if (productDiscounts) {
      queryString += queryString ? ' OR -combines_with:PRODUCT_DISCOUNTS' : '-combines_with:PRODUCT_DISCOUNTS';
    }
    queryString += queryString ? ' AND status:active' : 'status:active';

    const query = `
      query($after: String, $query_string: String) {
        discountNodes(first: 250, after: $after, query: $query_string, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              discount {
                ... on DiscountCodeBasic {
                  __typename
                  createdAt
                  title
                  status
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountCodeBxgy {
                  __typename
                  createdAt
                  status
                  title
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountCodeFreeShipping {
                  __typename
                  createdAt
                  status
                  title
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountAutomaticBasic {
                  __typename
                  createdAt
                  title
                  status
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountAutomaticBxgy {
                  __typename
                  createdAt
                  status
                  title
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountAutomaticApp {
                  __typename
                  endsAt
                  startsAt
                  title
                  status
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
              }
            }
          }
          pageInfo {
            hasNextPage
            startCursor
            endCursor
          }
        }
      }
    `;

    const variables = {
      after: after || null,
      query_string: queryString,
    };

    return this.client.query(query, variables);
  }

  /**
   * Get discount by title
   * Mirrors Rails: discount_by_title
   */
  async discountByTitle(title: string) {
    const query = `
      query($query_string: String) {
        discountNodes(first: 10, query: $query_string, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              discount {
                ... on DiscountCodeBasic {
                  __typename
                  createdAt
                  title
                  status
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountCodeBxgy {
                  __typename
                  createdAt
                  status
                  title
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountCodeFreeShipping {
                  __typename
                  createdAt
                  status
                  title
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountAutomaticBasic {
                  __typename
                  createdAt
                  title
                  status
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
                ... on DiscountAutomaticBxgy {
                  __typename
                  createdAt
                  status
                  title
                  combinesWith {
                    orderDiscounts
                    productDiscounts
                    shippingDiscounts
                  }
                }
              }
            }
          }
          pageInfo {
            hasNextPage
            startCursor
            endCursor
          }
        }
      }
    `;

    const queryString = `title:${title}`;
    const variables = {
      query_string: queryString,
    };

    return this.client.query(query, variables);
  }

  /**
   * Update discount combines_with settings
   * Mirrors Rails: update_discount_combines_with
   */
  async updateDiscountCombinesWith(params: {
    discountCodeNodeGid: string;
    orderDiscounts?: boolean;
    productDiscounts?: boolean;
    shippingDiscounts?: boolean;
  }) {
    const {
      discountCodeNodeGid,
      orderDiscounts = false,
      productDiscounts = false,
      shippingDiscounts = true,
    } = params;

    const query = `
      mutation discountCodeBasicUpdate($id: ID!, $basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicUpdate(id: $id, basicCodeDiscount: $basicCodeDiscount) {
          userErrors {
            field
            code
            message
          }
          codeDiscountNode {
            id
            codeDiscount {
              ... on DiscountCodeBasic {
                combinesWith {
                  orderDiscounts
                  productDiscounts
                  shippingDiscounts
                }
              }
            }
          }
        }
      }
    `;

    const variables = {
      id: discountCodeNodeGid,
      basicCodeDiscount: {
        combinesWith: {
          orderDiscounts,
          productDiscounts,
          shippingDiscounts,
        },
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Get discount from Shopify API
   * Mirrors Rails: get_discount_from_shopify_api
   */
  async getDiscountFromShopifyApi(discountCodeNodeGid: string) {
    const query = `
      query {
        node(id: "${discountCodeNodeGid}") {
          ... on DiscountCodeNode {
            id
            codeDiscount {
              ... on DiscountCodeBasic {
                title
                status
                codes(first: 10) {
                  nodes {
                    code
                  }
                }
                startsAt
                endsAt
                customerSelection {
                  ... on DiscountCustomerAll {
                    allCustomers
                  }
                  ... on DiscountCustomers {
                    customers {
                      id
                    }
                  }
                }
                customerGets {
                  value {
                    ... on DiscountPercentage {
                      percentage
                    }
                    ... on MoneyV2 {
                      amount
                      currencyCode
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Query discount by GID
   * Mirrors Rails: query_discount_by_gid
   */
  async queryDiscountByGid(discountCodeNodeGid: string) {
    const query = `
      query {
        discountNode(id: "${discountCodeNodeGid}") {
          id
          discount {
            ... on DiscountCodeBasic {
              __typename
              endsAt
              startsAt
              title
              status
              combinesWith {
                orderDiscounts
                productDiscounts
                shippingDiscounts
              }
            }
            ... on DiscountCodeBxgy {
              __typename
              endsAt
              startsAt
              status
              title
              combinesWith {
                orderDiscounts
                productDiscounts
                shippingDiscounts
              }
            }
            ... on DiscountCodeFreeShipping {
              __typename
              endsAt
              startsAt
              status
              title
              combinesWith {
                orderDiscounts
                productDiscounts
                shippingDiscounts
              }
            }
          }
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Helper: Value hash for discount
   * Mirrors Rails: value_hash
   */
  private valueHash(value: number, discount: any) {
    if (discount.discountType === 'fixed_amount') {
      return {
        discountAmount: {
          amount: value,
          appliesOnEachItem: false,
        },
      };
    } else {
      return {
        percentage: value,
      };
    }
  }

  /**
   * Helper: Collections for discount
   * Mirrors Rails: collections
   */
  private collections(discount: any) {
    if (discount.productType === 'ShopifyCollection') {
      // This would need to fetch the ShopifyCollection
      // For now, return empty arrays
      return {
        add: [],
        remove: [],
      };
    }
    return {
      add: [],
      remove: [],
    };
  }

  /**
   * Helper: Products for discount
   * Mirrors Rails: products
   */
  private products(discount: any) {
    if (discount.productType === 'ShopifyProduct') {
      if (discount.productVariantIds?.length > 0) {
        return {
          productVariantsToAdd: discount.productVariantIds.map(
            (id: string) => `gid://shopify/ProductVariant/${id}`
          ),
          productVariantsToRemove: [],
        };
      } else {
        // Would need to fetch ShopifyProduct
        return {
          productsToAdd: [],
          productsToRemove: [],
        };
      }
    }
    return {
      productsToAdd: [],
      productsToRemove: [],
    };
  }

  /**
   * Helper: Get Shopify user IDs and format
   * Mirrors Rails: get_shopify_user_ids_and_format
   */
  private async getShopifyUserIdsAndFormat(users: any[]): Promise<string[]> {
    // This would need to query ShopifyUser records
    // For now, return empty array - will be implemented when ShopifyUser service is available
    return [];
  }
}
