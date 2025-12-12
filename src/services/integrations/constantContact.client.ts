/**
 * Constant Contact API Client
 * Handles all Constant Contact API interactions
 */

const API_BASE_URL = 'https://api.cc.email/v3';

export class ConstantContactClient {
  private headers: Record<string, string>;
  private apiToken: string;

  constructor(apiToken: string) {
    this.apiToken = apiToken;
    this.headers = {
      'content-type': 'application/json',
      accept: 'application/json',
      Authorization: `Bearer ${apiToken}`,
      'cache-control': 'no-cache',
    };
  }

  /**
   * Refresh auth token
   */
  async refreshAuthToken(refreshToken: string): Promise<any> {
    const clientId = process.env.CONSTANT_CONTACT_CLIENT_ID;
    const clientSecret = process.env.CONSTANT_CONTACT_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('CONSTANT_CONTACT_CLIENT_ID and CONSTANT_CONTACT_CLIENT_SECRET must be set');
    }

    const authString = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const authHeaders = {
      'content-type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${authString}`,
      accept: 'application/json',
    };

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    const response = await fetch('https://authz.constantcontact.com/oauth2/default/v1/token', {
      method: 'POST',
      headers: authHeaders,
      body: body.toString(),
    });

    if (!response.ok) {
      throw new Error('Error refreshing constant contact auth token');
    }

    return response.json();
  }

  /**
   * Get contact by email
   */
  async getContactByEmail(email: string): Promise<any> {
    const url = new URL(`${API_BASE_URL}/contacts`);
    url.searchParams.set('email', email);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      throw new Error('Error getting contact by email');
    }

    return response.json();
  }

  /**
   * Get contact custom fields
   */
  async getContactCustomFields(): Promise<any> {
    const url = new URL(`${API_BASE_URL}/contact_custom_fields`);
    url.searchParams.set('limit', '100');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      throw new Error('Error getting contact custom fields');
    }

    return response.json();
  }

  /**
   * Create contact custom field
   */
  async createContactCustomField(label: string, type: string): Promise<any> {
    const body = {
      label,
      type,
    };

    const response = await fetch(`${API_BASE_URL}/contact_custom_fields`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error('Error creating contact custom field');
    }

    return response.json();
  }

  /**
   * Update contact custom fields
   */
  async updateContactCustomFields(contactId: string, customFields: any[]): Promise<any> {
    const url = new URL(`${API_BASE_URL}/contact_custom_fields`);
    url.searchParams.set('contact_id', contactId);

    const body = {
      custom_fields: customFields,
    };

    const response = await fetch(url.toString(), {
      method: 'PUT',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error('Error updating contact custom fields');
    }

    return response.json();
  }
}
