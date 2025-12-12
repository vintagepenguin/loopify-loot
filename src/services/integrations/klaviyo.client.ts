/**
 * Klaviyo API Client
 * Handles authentication and request building for Klaviyo API calls
 */

export class KlaviyoClient {
  private apiKey: string;
  private defaultHeaders: Record<string, string>;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.defaultHeaders = {
      Authorization: `Klaviyo-API-Key ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  /**
   * Build request options for Klaviyo API calls
   */
  buildRequestOpts(opts: Record<string, any> = {}): Record<string, any> {
    return {
      headers: this.defaultHeaders,
      page_size: 100,
      ...opts,
    };
  }

  /**
   * Get lists from Klaviyo with pagination
   */
  async getLists(opts: { pageCursor?: string } = {}): Promise<any> {
    const url = new URL('https://a.klaviyo.com/api/lists/');
    if (opts.pageCursor) {
      url.searchParams.set('page[cursor]', opts.pageCursor);
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.defaultHeaders,
    });

    if (!response.ok) {
      throw new Error(`Klaviyo API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Get segments from Klaviyo with pagination
   */
  async getSegments(opts: { pageCursor?: string } = {}): Promise<any> {
    const url = new URL('https://a.klaviyo.com/api/segments/');
    if (opts.pageCursor) {
      url.searchParams.set('page[cursor]', opts.pageCursor);
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.defaultHeaders,
    });

    if (!response.ok) {
      throw new Error(`Klaviyo API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Update profile in Klaviyo
   */
  async updateProfile(profileId: string, properties: Record<string, any>): Promise<any> {
    const body = {
      data: {
        type: 'profile',
        id: profileId,
        attributes: {
          properties,
        },
      },
    };

    const response = await fetch(`https://a.klaviyo.com/api/profiles/${profileId}/`, {
      method: 'PATCH',
      headers: this.defaultHeaders,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const errorMessage = (errorBody as any)?.errors?.[0]?.detail;
      
      // Klaviyo API key doesn't have permissions to write to customer profiles, swallow error
      if (errorMessage === 'Your API key is missing required scopes: profiles:write') {
        return null;
      }

      throw new Error(`Klaviyo API error: ${response.status} ${response.statusText} - ${errorMessage || ''}`);
    }

    return response.json();
  }
}
