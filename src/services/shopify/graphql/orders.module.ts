/**
 * Shopify GraphQL Orders Module
 * Mirrors Rails Shopify::Graphql::Orders
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class OrdersModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Get order fulfillments
   * Mirrors Rails: get_order_fulfillments
   */
  async getOrderFulfillments(shopifyOrder: { shopifyId: string }) {
    const query = `
      query {
        node(id: "gid://shopify/Order/${shopifyOrder.shopifyId}") {
          id
          ... on Order {
            name
            fulfillmentOrders(first: 25) {
              edges {
                node {
                  id
                  status
                  lineItems(first: 25){
                    edges {
                      node {
                        id
                        vendor
                      }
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
   * Partially fulfill order fulfillment orders
   * Mirrors Rails: partially_fulfill_order_fulfillment_orders
   */
  async partiallyFulfillOrderFulfillmentOrders(params: {
    fulfillmentOrderShopifyGid: string;
    lineItemShopifyGid: string;
  }) {
    const query = `
      mutation fulfillmentCreateV2($fulfillment: FulfillmentV2Input!) {
        fulfillmentCreateV2(fulfillment: $fulfillment) {
          fulfillment {
            id
            status
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      fulfillment: {
        lineItemsByFulfillmentOrder: {
          fulfillmentOrderId: params.fulfillmentOrderShopifyGid,
          fulfillmentOrderLineItems: {
            id: params.lineItemShopifyGid,
            quantity: 1,
          },
        },
        notifyCustomer: false,
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Get order IDs
   * Mirrors Rails: get_order_ids
   */
  async getOrderIds(params: {
    limit: number;
    sortKey: string;
    reverse?: boolean;
    after?: string;
    query?: string;
  }) {
    const { limit, sortKey, reverse = true, after, query: queryString } = params;

    const query = `
      query($after: String) {
        orders(first: ${limit}, sortKey: ${sortKey}, reverse: ${reverse}, after: $after, query: "${queryString || ''}") {
          edges {
            node {
              id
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

    return this.client.query(query, { after: after || null });
  }

  /**
   * Get paginated orders with details
   * Mirrors Rails: get_paginated_orders_with_details
   */
  async getPaginatedOrdersWithDetails(params: {
    limit: number;
    sortKey: string;
    reverse?: boolean;
    query?: string;
    after?: string;
  }) {
    const { limit, sortKey, reverse = true, query: queryString, after } = params;

    const query = `
      query($after: String) {
        orders(first: ${limit}, sortKey: ${sortKey}, reverse: ${reverse}, after: $after, query: "${queryString || ''}") {
          edges {
            node {
              id
              createdAt
              currencyCode
              currentCartDiscountAmountSet {
                presentmentMoney {
                  amount
                  currencyCode
                }
                shopMoney {
                  amount
                  currencyCode
                }
              }
              currentTotalDiscountsSet {
                presentmentMoney {
                  amount
                  currencyCode
                }
                shopMoney {
                  amount
                  currencyCode
                }
              }
              customer {
                email
                id
              }
              discountCodes
              fulfillmentOrders(first: 25) {
                edges {
                  node {
                    id
                    status
                    lineItems(first: 25){
                      edges {
                        node {
                          id
                          vendor
                        }
                      }
                    }
                  }
                }
              }
              lineItems(first: 50) {
                edges {
                  node {
                    id
                    name
                    variant {
                      id
                    }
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

    return this.client.query(query, { after: after || null });
  }

  /**
   * Get order return status
   * Mirrors Rails: get_order_return_status
   */
  async getOrderReturnStatus(orderGid: string) {
    const query = `
      query {
        node(id: "${orderGid}") {
          ... on Order {
            id
            name
            returnStatus
          }
        }
      }
    `;

    return this.client.query(query);
  }
}
