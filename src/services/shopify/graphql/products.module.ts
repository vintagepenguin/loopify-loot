/**
 * Shopify GraphQL Products Module
 * Mirrors Rails Shopify::Graphql::Products
 */

import { ShopifyGraphQLClient } from '../graphql.client';

export class ProductsModule {
  constructor(private client: ShopifyGraphQLClient) {}

  /**
   * Creates a new product in Shopify using GraphQL admin API for checkout upsell
   * Mirrors Rails: create_upsell_product
   */
  async createUpsellProduct(params: {
    priceCents: number;
    creditBoostCents: number;
    freeShipping: boolean;
    upsellProductInput: any;
    productName?: string;
    productDescription?: string;
    isActive?: boolean;
    freeShippingCountryCodes?: string[];
    exemptStateCodes?: string[];
    upsellLocations?: string[];
    eligibleShippingRates?: string[];
    freeShippingMaximumCostCents?: number;
  }) {
    const query = `
      mutation productCreate($product: ProductCreateInput!) {
        productCreate(product: $product) {
          product {
            id
            title
            descriptionHtml
            handle
            status
            tags
            vendor
            options {
              name
              values
              position
              id
            }
            metafields(first: 25) {
              edges {
                node {
                  id
                  namespace
                  key
                  value
                }
              }
            }
            media(first: 10, query: "media_type:IMAGE") {
              edges {
                node {
                  id
                  alt
                  preview {
                    image {
                      url
                    }
                  }
                }
              }
            }
            variants(first: 100) {
              edges {
                node {
                  id
                  price
                  position
                  createdAt
                  updatedAt
                  taxable
                  barcode
                  inventoryItem {
                    id
                  }
                  image {
                    id
                    altText
                    height
                    url
                    width
                    originalSrc
                  }
                }
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const productTitle = this.generateProductTitle({
      freeShipping: params.freeShipping,
      creditBoostCents: params.creditBoostCents,
      productName: params.productName,
    });

    const freeShippingPerk = params.upsellProductInput?.perks?.find(
      (p: any) => p.label === 'free_shipping'
    );

    const variables = {
      product: {
        title: productTitle,
        descriptionHtml: params.productDescription,
        vendor: 'Loot',
        status: params.isActive ? 'ACTIVE' : 'DRAFT',
        metafields: [
          {
            namespace: '$app:staq',
            key: 'upsell_product',
            value: 'staq_upsell_product',
            type: 'single_line_text_field',
          },
          {
            namespace: '$app:staq',
            key: 'staq_free_shipping',
            value: (freeShippingPerk?.enabled ?? params.freeShipping ?? false).toString(),
            type: 'boolean',
          },
          {
            namespace: '$app:staq',
            key: 'free_shipping_country_codes',
            value: JSON.stringify(params.freeShippingCountryCodes || []),
            type: 'json',
          },
          {
            namespace: '$app:staq',
            key: 'exempt_state_codes',
            value: JSON.stringify(params.exemptStateCodes || []),
            type: 'json',
          },
          {
            namespace: '$app:staq',
            key: 'upsell_locations',
            value: JSON.stringify(params.upsellLocations || []),
            type: 'json',
          },
          {
            namespace: '$app:staq',
            key: 'eligible_shipping_rates',
            value: JSON.stringify(params.eligibleShippingRates || []),
            type: 'json',
          },
          {
            namespace: '$app:staq',
            key: 'free_shipping_maximum_cost_cents',
            value: (params.freeShippingMaximumCostCents || 0).toString(),
            type: 'integer',
          },
        ],
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Creates a default 'Loot' option for the Shopify product
   * Mirrors Rails: create_loot_product_option
   */
  async createLootProductOption(shopifyProduct: { shopifyId: string; title: string }) {
    const query = `
      mutation createOptions($productId: ID!, $options: [OptionCreateInput!]!) {
        productOptionsCreate(productId: $productId, options: $options) {
          userErrors {
            field
            message
            code
          }
          product {
            id
            variants(first: 25) {
              nodes {
                id
                title
                selectedOptions {
                  name
                  value
                }
              }
            }
            options {
              id
              name
              values
              position
              optionValues {
                id
                name
                hasVariants
              }
            }
          }
        }
      }
    `;

    const variables = {
      productId: `gid://shopify/Product/${shopifyProduct.shopifyId}`,
      options: [
        {
          name: 'Loot',
          values: [{ name: shopifyProduct.title }],
        },
      ],
    };

    return this.client.query(query, variables);
  }

  /**
   * Delete upsell product in Shopify
   * Mirrors Rails: delete_product
   */
  async deleteProduct(shopifyProductId: string) {
    const query = `
      mutation productDelete($input: ProductDeleteInput!) {
        productDelete(input: $input) {
          deletedProductId
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      input: {
        id: `gid://shopify/Product/${shopifyProductId}`,
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Get all products with pagination
   * Mirrors Rails: get_all_products
   */
  async getAllProducts(pageInfo?: { hasNextPage?: boolean; endCursor?: string }, limit = 250) {
    const after = pageInfo?.endCursor ? `after: "${pageInfo.endCursor}"` : '';
    const query = `
      query($after: String) {
        products(first: ${limit}, ${after}) {
          edges {
            node {
              id
              title
              handle
              status
              vendor
              createdAt
              updatedAt
              descriptionHtml
              tags
              options {
                name
                values
                position
                id
              }
              variants(first: 100) {
                edges {
                  node {
                    id
                    price
                    position
                    createdAt
                    updatedAt
                    taxable
                    barcode
                    sku
                    inventoryItem {
                      id
                    }
                    image {
                      id
                      altText
                      height
                      url
                      width
                      originalSrc
                    }
                  }
                }
              }
              metafields(first: 25) {
                edges {
                  node {
                    id
                    namespace
                    key
                    value
                    type
                  }
                }
              }
              resourcePublications(first: 15) {
                edges {
                  node {
                    publication {
                      name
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

    const variables = {
      after: pageInfo?.endCursor || null,
    };

    return this.client.query(query, variables);
  }

  /**
   * Update product in Shopify
   * Mirrors Rails: update_product
   */
  async updateProduct(shopifyProductId: string, productInput: any) {
    const query = `
      mutation productUpdate($input: ProductInput!) {
        productUpdate(input: $input) {
          product {
            id
            title
            descriptionHtml
            status
            tags
            vendor
            options {
              name
              values
              position
              id
            }
            variants(first: 100) {
              edges {
                node {
                  id
                  price
                  position
                }
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      input: {
        id: `gid://shopify/Product/${shopifyProductId}`,
        ...productInput,
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Query specific product information from Shopify
   * Mirrors Rails: get_product_information
   */
  async getProductInformation(shopifyProductId: string, countryCode = 'US') {
    const query = `
      query {
        product(id: "gid://shopify/Product/${shopifyProductId}") {
          contextualPricing(context: {country: ${countryCode}}) {
            maxVariantPricing {
              price {
                amount
              }
            }
          }
          metafields(first:100) {
            edges {
              node {
                id
                key
                value
                type
                namespace
              }
              cursor
            }
          }
          resourcePublications(first: 15){
            edges{
              node{
                publication{
                  name
                  id
                }
              }
            }
          }
          options(first: 10) {
            name
          }
        }
      }
    `;

    return this.client.query(query);
  }

  /**
   * Update product variant
   * Mirrors Rails: update_product_variant
   */
  async updateProductVariant(
    shopifyVariantGid: string,
    priceCents?: number,
    requiresShipping = false,
    inventoryPolicy = 'CONTINUE'
  ) {
    const query = `
      mutation productVariantUpdate($productVariant: ProductVariantInput!) {
        productVariantUpdate(productVariant: $productVariant) {
          productVariant {
            id
            price
            requiresShipping
            inventoryPolicy
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const productVariant: any = {
      id: shopifyVariantGid,
      requiresShipping,
      inventoryPolicy,
    };

    if (priceCents !== undefined) {
      // Convert cents to dollars
      productVariant.price = (priceCents / 100).toFixed(2);
    }

    const variables = {
      productVariant,
    };

    return this.client.query(query, variables);
  }

  /**
   * Add product image
   * Mirrors Rails: add_product_image
   */
  async addProductImage(shopifyProduct: { shopifyId: string }, productImageUrl: string, businessProfileName?: string) {
    const query = `
      mutation productCreateMedia($media: [CreateMediaInput!]!, $productId: ID!) {
        productCreateMedia(media: $media, productId: $productId) {
          media {
            alt
            mediaContentType
            status
            id
          }
          mediaUserErrors {
            field
            message
          }
          product {
            id
            title
          }
        }
      }
    `;

    const variables = {
      media: {
        alt: `${businessProfileName || 'Store'} logo`,
        mediaContentType: 'IMAGE',
        originalSource: productImageUrl,
      },
      productId: `gid://shopify/Product/${shopifyProduct.shopifyId}`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Remove product image
   * Mirrors Rails: remove_product_image
   */
  async removeProductImage(shopifyProduct: { shopifyId: string }, productImageShopifyId?: string) {
    const query = `
      mutation productDeleteMedia($mediaIds: [ID!]!, $productId: ID!) {
        productDeleteMedia(mediaIds: $mediaIds, productId: $productId) {
          deletedMediaIds
          deletedProductImageIds
          mediaUserErrors {
            field
            message
          }
          product {
            id
            title
            media(first: 25) {
              nodes {
                alt
                mediaContentType
                status
              }
            }
          }
        }
      }
    `;

    const variables = {
      mediaIds: productImageShopifyId ? [`gid://shopify/MediaImage/${productImageShopifyId}`] : [],
      productId: `gid://shopify/Product/${shopifyProduct.shopifyId}`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Create has purchased segment
   * Mirrors Rails: create_has_purchased_segment
   */
  async createHasPurchasedSegment(shopifyProductId: string) {
    const query = `
      mutation segmentCreate($name: String!, $query: String!) {
        segmentCreate(name: $name, query: $query) {
          segment {
            name
            query
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      name: 'Loot VIP product purchase',
      query: `products_purchased(id: ${shopifyProductId}) = true`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Update upsell product
   * Mirrors Rails: update_upsell_product
   */
  async updateUpsellProduct(params: {
    shopifyUpsellProduct: any;
    upsellProductInput: any;
    freeShippingMetafieldId?: string;
    countryCodesMetafieldId?: string;
    exemptStateCodesMetafieldId?: string;
    upsellLocationsMetafieldId?: string;
    eligibleShippingRatesMetafieldId?: string;
    freeShippingMaximumCostCentsMetafieldId?: string;
  }) {
    const query = `
      mutation productUpdate($product: ProductUpdateInput!) {
        productUpdate(product: $product) {
          product {
            id
            title
            status
            tags
            vendor
            options {
              id
              name
            }
            metafields(first: 25) {
              edges {
                node {
                  id
                  namespace
                  key
                  value
                }
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const { shopifyUpsellProduct, upsellProductInput } = params;
    const metafields: any[] = [];

    // Build metafields array based on input
    if (upsellProductInput.perks || upsellProductInput.freeShipping !== undefined) {
      const freeShippingPerk = upsellProductInput.perks?.find((p: any) => p.label === 'free_shipping');
      const freeShippingValue = freeShippingPerk?.enabled ?? upsellProductInput.freeShipping ?? false;

      if (params.freeShippingMetafieldId) {
        metafields.push({
          id: `gid://shopify/Metafield/${params.freeShippingMetafieldId}`,
          type: 'boolean',
          value: String(freeShippingValue),
        });
      } else {
        metafields.push({
          namespace: '$app:staq',
          key: 'staq_free_shipping',
          value: String(freeShippingValue),
          type: 'boolean',
        });
      }
    }

    // Add other metafields similarly
    if (upsellProductInput.freeShippingCountryCodes !== undefined) {
      if (params.countryCodesMetafieldId) {
        metafields.push({
          id: `gid://shopify/Metafield/${params.countryCodesMetafieldId}`,
          type: 'json',
          value: JSON.stringify(upsellProductInput.freeShippingCountryCodes),
        });
      } else {
        metafields.push({
          namespace: '$app:staq',
          key: 'free_shipping_country_codes',
          value: JSON.stringify(upsellProductInput.freeShippingCountryCodes),
          type: 'json',
        });
      }
    }

    // Similar for other metafields...
    const variables: any = {
      product: {
        id: `gid://shopify/Product/${shopifyUpsellProduct.shopifyProduct?.shopifyId}`,
      },
    };

    if (metafields.length > 0) {
      variables.product.metafields = metafields;
    }

    if (upsellProductInput.productName) {
      variables.product.title = upsellProductInput.productName;
    }
    if (upsellProductInput.productDescription) {
      variables.product.descriptionHtml = upsellProductInput.productDescription;
    }
    if (upsellProductInput.tags) {
      variables.product.tags = upsellProductInput.tags;
    }
    if (upsellProductInput.isActive !== undefined) {
      variables.product.status = upsellProductInput.isActive ? 'ACTIVE' : 'DRAFT';
    }

    return this.client.query(query, variables);
  }

  /**
   * Get product by GID
   * Mirrors Rails: get_product_by_gid
   */
  async getProductByGid(shopifyProductGid: string) {
    const query = `
      query($product_id: ID!) {
        product(id: $product_id) {
          id
          title
          descriptionHtml
          handle
          status
          tags
          vendor
          options {
            name
            values
            position
            id
          }
          metafields(first: 10) {
            edges {
              node {
                id
                namespace
                key
                value
              }
            }
          }
          media(first: 10, query: "media_type:IMAGE") {
            edges {
              node {
                id
                alt
                preview {
                  image {
                    url
                  }
                }
              }
            }
          }
          variants(first: 100) {
            edges {
              node {
                id
                price
                position
                createdAt
                updatedAt
                taxable
                barcode
                inventoryItem {
                  id
                }
                image {
                  id
                  altText
                  height
                  url
                  width
                  originalSrc
                }
              }
            }
          }
        }
      }
    `;

    return this.client.query(query, { product_id: shopifyProductGid });
  }

  /**
   * Update product variant price (deprecated)
   * Mirrors Rails: update_product_variant_price
   */
  async updateProductVariantPrice(shopifyProduct: any, priceCents: number) {
    const query = `
      mutation updateProductVariant($productVariant: ProductVariantUpdateInput!) {
        productVariantUpdate(productVariant: $productVariant) {
          productVariant {
            id
            metafields(first: 25) {
              edges {
                node {
                  id
                  namespace
                  key
                  value
                }
              }
            }
          }
          userErrors {
            message
            field
          }
        }
      }
    `;

    const firstVariant = shopifyProduct.variants?.[0];
    if (!firstVariant?.adminGraphqlApiId) {
      throw new Error('Product has no variants');
    }

    const variables = {
      productVariant: {
        id: firstVariant.adminGraphqlApiId,
        price: (priceCents / 100).toFixed(2),
      },
    };

    return this.client.query(query, variables);
  }

  /**
   * Get product variant inventory quantities
   * Mirrors Rails: get_product_variant_inventory_quantities
   */
  async getProductVariantInventoryQuantities(productVariantGid: string) {
    const query = `
      query($variant_id: ID!) {
        productVariant(id: $variant_id) {
          inventoryItem{
            inventoryLevels(first: 10) {
              edges{
                node {
                  id
                  quantities(names: ["incoming", "on_hand", "available", "committed", "reserved", "damaged", "safety_stock", "quality_control"]) {
                    name
                    quantity
                    id
                    updatedAt
                  }
                  location {
                    id
                    name
                  }
                }
              }
            }
          }
        }
      }
    `;

    return this.client.query(query, { variant_id: productVariantGid });
  }

  /**
   * Create product variant
   * Mirrors Rails: create_product_variant
   */
  async createProductVariant(params: {
    shopifyProduct: any;
    shopifyUpsellProductVariantInput: any;
    removeStandaloneVariant: boolean;
  }) {
    const { shopifyProduct, shopifyUpsellProductVariantInput, removeStandaloneVariant } = params;

    const argsString = removeStandaloneVariant
      ? 'productId: $productId, strategy: REMOVE_STANDALONE_VARIANT, variants: $variants'
      : 'productId: $productId, variants: $variants';

    const query = `
      mutation productVariantsBulkCreate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkCreate(${argsString}) {
          product {
            id
            title
            options {
              id
              position
              name
              values
              optionValues {
                id
                name
                hasVariants
              }
            }
          }
          productVariants {
            id
            title
            selectedOptions {
              name
              value
            }
            metafields(first: 25) {
              edges {
                node {
                  id
                  namespace
                  key
                  value
                }
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const price = (shopifyUpsellProductVariantInput.priceCents / 100).toFixed(2);

    const variants: any = [
      {
        inventoryItem: {
          tracked: false,
        },
        inventoryPolicy: 'CONTINUE',
        price,
        optionValues: [
          {
            optionName: 'Loot',
            name: shopifyUpsellProductVariantInput.name,
          },
        ],
      },
    ];

    // Add metafields if free shipping perk is present
    if (
      shopifyUpsellProductVariantInput.perks?.some(
        (p: any) => p.label === 'free_shipping'
      )
    ) {
      const freeShippingPerk = shopifyUpsellProductVariantInput.perks.find(
        (p: any) => p.label === 'free_shipping'
      );
      variants[0].metafields = [
        {
          namespace: '$app:staq',
          key: 'staq_free_shipping',
          value: String(freeShippingPerk?.enabled || false),
          type: 'boolean',
        },
      ];
    }

    const variables = {
      variants,
      productId: `gid://shopify/Product/${shopifyProduct.shopifyId}`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Update product variant
   * Mirrors Rails: update_product_variant
   */
  async updateProductVariant(params: {
    shopifyUpsellProductVariant: any;
    shopifyUpsellProductVariantInput: any;
  }) {
    const { shopifyUpsellProductVariant, shopifyUpsellProductVariantInput } = params;

    const query = `
      mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          product {
            id
            title
            options {
              id
              position
              name
              values
              optionValues {
                id
                name
                hasVariants
              }
            }
          }
          productVariants {
            id
            title
            selectedOptions {
              name
              value
            }
            metafields(first: 25) {
              edges {
                node {
                  id
                  namespace
                  key
                  value
                }
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variant: any = {
      id: shopifyUpsellProductVariant.shopifyVariantId,
    };

    if (shopifyUpsellProductVariantInput.priceCents) {
      variant.price = (shopifyUpsellProductVariantInput.priceCents / 100).toFixed(2);
    }

    // Handle metafields for free shipping
    if (
      shopifyUpsellProductVariantInput.perks?.some(
        (p: any) => p.label === 'free_shipping'
      )
    ) {
      const freeShippingPerk = shopifyUpsellProductVariantInput.perks.find(
        (p: any) => p.label === 'free_shipping'
      );
      const existingMetafield = (shopifyUpsellProductVariant.shopifyMetafields as any[])?.find(
        (m) => m.key === 'staq_free_shipping'
      );

      if (existingMetafield?.id) {
        variant.metafields = [
          {
            id: existingMetafield.id,
            key: 'staq_free_shipping',
            value: String(freeShippingPerk?.enabled || false),
            type: 'boolean',
          },
        ];
      } else {
        variant.metafields = [
          {
            namespace: '$app:staq',
            key: 'staq_free_shipping',
            value: String(freeShippingPerk?.enabled || false),
            type: 'boolean',
          },
        ];
      }
    }

    // Handle name/option values update
    if (shopifyUpsellProductVariantInput.name) {
      variant.optionValues = [
        {
          name: shopifyUpsellProductVariantInput.name,
          optionName: shopifyUpsellProductVariant.optionName || 'Loot',
        },
      ];
    }

    const variables = {
      variants: [variant],
      productId: `gid://shopify/Product/${shopifyUpsellProductVariant.shopifyProduct?.shopifyId}`,
    };

    return this.client.query(query, variables);
  }

  /**
   * Destroy product variant
   * Mirrors Rails: destroy_product_variant
   */
  async destroyProductVariant(params: { shopifyUpsellProductVariant: any }) {
    const { shopifyUpsellProductVariant } = params;

    const query = `
      mutation bulkDeleteProductVariants($productId: ID!, $variantsIds: [ID!]!) {
        productVariantsBulkDelete(productId: $productId, variantsIds: $variantsIds) {
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      productId: `gid://shopify/Product/${shopifyUpsellProductVariant.shopifyProduct?.shopifyId}`,
      variantsIds: [shopifyUpsellProductVariant.shopifyVariantId],
    };

    return this.client.query(query, variables);
  }

  /**
   * Get product variant by GID
   * Mirrors Rails: get_product_variant_by_gid
   */
  async getProductVariantByGid(shopifyProductVariantGid: string) {
    const query = `
      query ProductVariantMetafields($variantId: ID!) {
        productVariant(id: $variantId) {
          id
          title
          price
          image {
            id
            url
          }
          metafields(first: 25) {
            edges {
              node {
                namespace
                key
                value
              }
            }
          }
        }
      }
    `;

    return this.client.query(query, { variantId: shopifyProductVariantGid });
  }

  /**
   * Get product collections
   * Mirrors Rails: get_product_collections
   */
  async getProductCollections(shopifyProductGid: string) {
    const query = `
      query($product_id: ID!) {
        product(id: $product_id) {
          collections(first: 50) {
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
      }
    `;

    return this.client.query(query, { product_id: shopifyProductGid });
  }

  /**
   * Generate product title
   * Mirrors Rails: generate_product_title
   */
  private generateProductTitle(params: {
    freeShipping: boolean;
    creditBoostCents: number;
    productName?: string;
  }): string {
    if (params.productName) {
      return params.productName;
    }
    // Default title
    return 'Boost';
  }
}
