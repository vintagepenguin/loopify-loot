/**
 * Shopify GraphQL Stores Module
 * Mirrors Rails Shopify::Graphql::Stores
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class StoresModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Get Shopify store information
   * Mirrors Rails: get_shopify_store
   */
  async getShopifyStore() {
    const query = `
      query {
        shop {
          name
          currencyCode
          checkoutApiSupported
          taxesIncluded
          resourceLimits {
            maxProductVariants
          }
          ianaTimezone
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Get store locations
   * Mirrors Rails: get_store_locations
   */
  async getStoreLocations() {
    const query = `
      query {
        locations(first: 20) {
          edges {
            node {
              id
              name
              address {
                address1
                address2
                city
                countryCode
                zip
                phone
                provinceCode
              }
              fulfillsOnlineOrders
            }
          }
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Add store location
   * Mirrors Rails: add_store_location
   */
  async addStoreLocation(input: any) {
    const query = `
      mutation createLocation($input: LocationAddInput!) {
        locationAdd(input: $input) {
          location {
            id
            name
            address {
              address1
              address2
              city
              countryCode
              zip
              phone
              provinceCode
            }
            fulfillsOnlineOrders
          }
        }
      }
    `;

    const variables = {
      input,
    };

    return this.client.query(query, variables);
  }
}
