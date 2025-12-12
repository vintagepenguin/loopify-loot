/**
 * Shopify GraphQL Publications Module
 * Mirrors Rails Shopify::Graphql::Publications
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class PublicationsModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Get publications
   * Mirrors Rails: get_publications
   */
  async getPublications() {
    const query = `
      query {
        publications(first: 50) {
          edges {
            node {
              name
              id
            }
          }
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Publish publishable
   * Mirrors Rails: publishable_publish
   */
  async publishablePublish(params: {
    shopifyObjectGid: string;
    publicationId: string;
  }) {
    const query = `
      mutation publishablePublish($id: ID!, $input: [PublicationInput!]!) {
        publishablePublish(id: $id, input: $input) {
          publishable {
            availablePublicationsCount {
              count
            }
            resourcePublicationsCount {
              count
            }
            resourcePublications(first: 50) {
              edges {
                node {
                  channel {
                    id
                    name
                  }
                }
              }
            }
          }
          shop {
            publicationCount
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      id: params.shopifyObjectGid,
      input: [
        {
          publicationId: params.publicationId,
        },
      ],
    };

    return this.client.query(query, variables);
  }
}
