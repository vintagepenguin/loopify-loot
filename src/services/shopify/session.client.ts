/**
 * Shopify Session Client
 * Handles Shopify API session creation and management
 */

export interface ShopifySessionConfig {
  shop: string;
  accessToken: string;
}

export class ShopifySessionClient {
  /**
   * Create a Shopify session object
   * Mirrors Rails: ShopifyAPI::Auth::Session.new(shop: shopify_domain, access_token: access_token)
   */
  static createSession(config: ShopifySessionConfig) {
    return {
      shop: config.shop,
      accessToken: config.accessToken,
    };
  }

  /**
   * Validate session has required fields
   */
  static validateSession(session: any): boolean {
    return !!(session?.shop && session?.accessToken);
  }
}
