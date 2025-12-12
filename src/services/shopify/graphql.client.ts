/**
 * Shopify GraphQL API Client
 * Mirrors Rails Shopify::Graphql::Client with all modules
 */

import '@shopify/shopify-api/adapters/node';
import { shopifyApi, LATEST_API_VERSION, Session } from '@shopify/shopify-api';
import { CriticalError } from '../../utils/errors';
import { ShopifySessionClient } from './session.client';
import { ProductsModule } from './graphql/products.module';
import { DiscountsModule } from './graphql/discounts.module';
import { OrdersModule } from './graphql/orders.module';
import { StoresModule } from './graphql/stores.module';
import { CollectionsModule } from './graphql/collections.module';
import { CustomersModule } from './graphql/customers.module';
import { PublicationsModule } from './graphql/publications.module';

export interface GraphQLClientConfig {
  shopifyDomain: string;
  accessToken: string;
  businessProfileId: string;
  installedApp: boolean;
}

export interface GraphQLResponse {
  data?: any;
  errors?: Array<{ message: string; field?: string[] }>;
  extensions?: any;
}

// Initialize Shopify API once (singleton pattern)
let shopifyApiInstance: any = null;

function getShopifyApi() {
  if (!shopifyApiInstance) {
    shopifyApiInstance = shopifyApi({
      apiKey: process.env.SHOPIFY_API_KEY || '',
      apiSecretKey: process.env.SHOPIFY_API_SECRET_KEY || '',
      scopes: (process.env.SHOPIFY_SCOPES || '').split(',').map((s) => s.trim()).filter(Boolean),
      hostName: process.env.SERVER_HOST_URL?.replace(/^https?:\/\//, '') || '',
      apiVersion: (process.env.SHOPIFY_API_VERSION as any) || LATEST_API_VERSION,
      isEmbeddedApp: false,
    });
  }
  return shopifyApiInstance;
}

export class ShopifyGraphQLClient {
  private shopifyDomain: string;
  private accessToken: string;
  private businessProfileId: string;
  private installedApp: boolean;
  private api: any;
  private session: Session;
  private graphqlClient: any;

  // Modules
  public products: ProductsModule;
  public discounts: DiscountsModule;
  public orders: OrdersModule;
  public stores: StoresModule;
  public collections: CollectionsModule;
  public customers: CustomersModule;
  public publications: PublicationsModule;

  constructor(config: GraphQLClientConfig) {
    if (!config.installedApp) {
      throw new CriticalError('This business does not have the Staq App installed');
    }

    this.shopifyDomain = config.shopifyDomain;
    this.accessToken = config.accessToken;
    this.businessProfileId = config.businessProfileId;
    this.installedApp = config.installedApp;

    // Initialize Shopify API
    this.api = getShopifyApi();

    // Create session
    const sessionConfig = ShopifySessionClient.createSession({
      shop: this.shopifyDomain,
      accessToken: this.accessToken,
    });
    this.session = new Session({
      shop: sessionConfig.shop,
      accessToken: sessionConfig.accessToken,
      state: '',
      isOnline: false,
    });

    // Create GraphQL client
    this.graphqlClient = new this.api.clients.Graphql({ session: this.session });

    // Initialize modules
    this.products = new ProductsModule(this);
    this.discounts = new DiscountsModule(this);
    this.orders = new OrdersModule(this);
    this.stores = new StoresModule(this);
    this.collections = new CollectionsModule(this);
    this.customers = new CustomersModule(this);
    this.publications = new PublicationsModule(this);
  }

  /**
   * Execute a GraphQL query or mutation
   * @param query GraphQL query string
   * @param variables Variables for the query
   */
  async query(query: string, variables?: Record<string, any>): Promise<GraphQLResponse> {
    try {
      const response = await this.graphqlClient.request(query, { variables });
      return response as GraphQLResponse;
    } catch (error: any) {
      const extensions = {
        errors: error.body?.errors || error.message,
        shopify_error_code: error.code || error.status,
        shopify_domain: this.shopifyDomain,
      };
      throw new CriticalError(`Shopify GraphQL API Error: ${error.message}`, extensions);
    }
  }

  /**
   * Get the underlying Shopify API instance
   */
  getApi() {
    return this.api;
  }

  /**
   * Get the current session
   */
  getSession() {
    return this.session;
  }
}
