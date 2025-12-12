/**
 * Shopify REST API Client
 * Thin wrapper around Shopify REST API with rate limiting protection
 * Mirrors Rails Shopify::Client
 */

import '@shopify/shopify-api/adapters/node';
import { shopifyApi, LATEST_API_VERSION, Session } from '@shopify/shopify-api';
import { CriticalError } from '../../utils/errors';

export interface RestClientRequest {
  path: string;
  query?: Record<string, any>;
  body?: any;
}

export interface RestClientResponse {
  body: any;
  code?: number;
  nextPageInfo?: () => string | null;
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

export class ShopifyRestClient {
  private shopifyDomain: string;
  private accessToken: string;
  private api: any;
  private session: Session;
  private restClient: any;

  constructor(shopifyDomain: string, accessToken: string) {
    this.shopifyDomain = shopifyDomain;
    this.accessToken = accessToken;

    // Initialize Shopify API
    this.api = getShopifyApi();

    // Create session
    this.session = new Session({
      shop: shopifyDomain,
      accessToken: accessToken,
      state: '',
      isOnline: false,
    });

    // Create REST client
    this.restClient = new this.api.clients.Rest({ session: this.session });
  }

  /**
   * GET request with rate limit protection
   */
  async get(opts: RestClientRequest): Promise<RestClientResponse> {
    return this.withRateLimitProtection('get', opts, async () => {
      const response = await this.restClient.get({
        path: opts.path,
        query: opts.query,
      });

      return this.handleResponse(response);
    });
  }

  /**
   * POST request with rate limit protection
   */
  async post(opts: RestClientRequest): Promise<RestClientResponse> {
    return this.withRateLimitProtection('post', opts, async () => {
      const response = await this.restClient.post({
        path: opts.path,
        body: opts.body,
        query: opts.query,
      });

      return this.handleResponse(response);
    });
  }

  /**
   * PUT request with rate limit protection
   */
  async put(opts: RestClientRequest): Promise<RestClientResponse> {
    return this.withRateLimitProtection('put', opts, async () => {
      const response = await this.restClient.put({
        path: opts.path,
        body: opts.body,
        query: opts.query,
      });

      return this.handleResponse(response);
    });
  }

  /**
   * DELETE request with rate limit protection
   */
  async delete(opts: RestClientRequest): Promise<RestClientResponse> {
    return this.withRateLimitProtection('delete', opts, async () => {
      const response = await this.restClient.delete({
        path: opts.path,
        query: opts.query,
      });

      return this.handleResponse(response);
    });
  }

  /**
   * Handle rate limiting - retry on 429 errors
   * Mirrors Rails with_rate_limit_protection
   */
  private async withRateLimitProtection(
    verb: string,
    opts: RestClientRequest,
    requestFn: () => Promise<any>
  ): Promise<RestClientResponse> {
    try {
      return await requestFn();
    } catch (error: any) {
      if (error.code === 429 || error.statusCode === 429) {
        // Rate limit exceeded - sleep 1 second and retry
        await new Promise((resolve) => setTimeout(resolve, 1000));
        return this[verb as keyof this](opts) as Promise<RestClientResponse>;
      } else {
        // Re-throw with proper error formatting
        const path = opts.path;
        const extensions = {
          errors: error.body?.errors || error.message,
          shopify_error_code: error.code || error.statusCode,
          path,
        };
        throw new CriticalError(`Shopify API Error Response for ${path}`, extensions);
      }
    }
  }

  /**
   * Handle HTTP response and extract body
   */
  private handleResponse(response: any): RestClientResponse {
    const body = response.body || response.data || {};

    return {
      body,
      code: response.statusCode || 200,
      nextPageInfo: () => {
        // Extract next page info from Link header if present
        const linkHeader = response.headers?.['link'] || response.headers?.Link;
        if (linkHeader) {
          const match = String(linkHeader).match(/<([^>]+)>; rel="next"/);
          return match ? match[1] : null;
        }
        // Also check for page_info in query params for Shopify pagination
        if (response.pageInfo?.nextPageUrl) {
          return response.pageInfo.nextPageUrl;
        }
        return null;
      },
    };
  }
}
