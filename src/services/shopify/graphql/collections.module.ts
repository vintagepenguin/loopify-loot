/**
 * Shopify GraphQL Collections Module
 * Mirrors Rails Shopify::Graphql::Collections
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class CollectionsModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Get collection by title
   * Mirrors Rails: get_collection_by_title
   */
  async getCollectionByTitle(title: string) {
    const query = `
      query($query_string: String) {
        collections(first: 1, query: $query_string) {
          edges {
            node {
              id
              title
              handle
              updatedAt
              sortOrder
              ruleSet {
                rules {
                  column
                  condition
                  conditionObject
                  relation
                }
              }
            }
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
   * Get collection by GID
   * Mirrors Rails: get_collection_by_gid
   */
  async getCollectionByGid(shopifyGid: string) {
    const query = `
      query {
        collection(id: "${shopifyGid}") {
          id
          title
          handle
          updatedAt
          sortOrder
          ruleSet {
            appliedDisjunctively
            rules {
              column
              condition
              conditionObject
              relation
            }
          }
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Update collection rules
   * Mirrors Rails: update_rules
   */
  async updateRules(shopifyGid: string, rules: any[]) {
    const query = `
      mutation updateCollectionRules($input: CollectionInput!) {
        collectionUpdate(input: $input) {
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      input: {
        id: shopifyGid,
        ruleSet: {
          appliedDisjunctively: false,
          rules,
        },
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Create collection
   * Mirrors Rails: create_collection
   */
  async createCollection(input: any) {
    const query = `
      mutation createCollection($input: CollectionInput!) {
        collectionCreate(input: $input) {
          collection {
            id
            title
            ruleSet {
              appliedDisjunctively
              rules {
                column
                condition
                relation
              }
            }
            productsCount {
              count
            }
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
