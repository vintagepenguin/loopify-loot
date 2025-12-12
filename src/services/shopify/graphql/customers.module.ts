/**
 * Shopify GraphQL Customers Module
 * Mirrors Rails Shopify::Graphql::Customers
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class CustomersModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Get customers (paginated)
   * Mirrors Rails: get_customers
   */
  async getCustomers(after?: string) {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const dateString = sixMonthsAgo.toISOString().split('T')[0];

    const query = `
      query($after: String) {
        customers(after: $after, first: 10, query: "updated_at:>${dateString}") {
          edges {
            node {
              id
              updatedAt
              email
            }
          }
        }
      }
    `;

    const variables = {
      after: after || null,
    };

    return this.client.query(query, variables);
  }

  /**
   * Add tags to customer
   * Mirrors Rails: add_tags_to_customer
   */
  async addTagsToCustomer(params: { customerId: string; tags: string[] }) {
    const query = `
      mutation updateCustomerMetafields($input: CustomerInput!) {
        customerUpdate(input: $input) {
          customer {
            id
            tags
          }
          userErrors {
            message
            field
          }
        }
      }
    `;

    const variables = {
      input: {
        tags: params.tags,
        id: `gid://shopify/Customer/${params.customerId}`,
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Get customer tags by ID
   * Mirrors Rails: get_customer_tags_by_id
   */
  async getCustomerTagsById(customerId: string) {
    const query = `
      query {
        customer(id: "gid://shopify/Customer/${customerId}") {
          id
          tags
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Get customer order count by ID
   * Mirrors Rails: get_customer_order_count_by_id
   */
  async getCustomerOrderCountById(customerId: string) {
    const query = `
      query {
        customer(id: "gid://shopify/Customer/${customerId}") {
          id
          tags
          numberOfOrders
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Get customer by GID
   * Mirrors Rails: get_customer_by_gid
   */
  async getCustomerByGid(customerGid: string) {
    const query = `
      query {
        node(id: "${customerGid}") {
          ... on Customer {
            id
            email
            firstName
            lastName
            phone
            tags
            orders(first: 10) {
              edges {
                node {
                  id
                  name
                  totalPriceSet {
                    shopMoney {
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
}
