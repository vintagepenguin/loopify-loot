/**
 * Sendlane API Client
 * Handles all Sendlane API interactions
 */

export interface SendlaneBusinessProfile {
  id: string;
  sendlaneToken: string | null;
  sendlaneIntegrationToken?: string | null;
}

export class SendlaneClient {
  private headers: Record<string, string>;
  private businessProfile: SendlaneBusinessProfile;

  constructor(businessProfile: SendlaneBusinessProfile) {
    if (!businessProfile.sendlaneToken) {
      throw new Error('Sendlane token is required');
    }

    this.businessProfile = businessProfile;
    this.headers = {
      Authorization: `Bearer ${businessProfile.sendlaneToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  /**
   * Get or create custom field ID for "Loot Link"
   */
  async getCustomFieldId(): Promise<string | null> {
    const response = await fetch('https://api.sendlane.com/v2/custom-fields', {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const customField = data.data?.find((field: any) => field.name === 'Loot Link');

    if (customField) {
      return customField.id;
    }

    // Create the field if it doesn't exist
    const createResponse = await fetch('https://api.sendlane.com/v2/custom-fields', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({ name: 'Loot Link' }),
    });

    if (!createResponse.ok) {
      return null;
    }

    const createData = await createResponse.json();
    return createData.data?.id || null;
  }

  /**
   * Get lists with recursive pagination
   */
  async getLists(page: string = 'https://api.sendlane.com/v2/lists'): Promise<any[]> {
    const response = await fetch(page, {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    const lists = (data.data || []).map((list: any) => ({
      integration_id: list.id,
      title: list.name,
      type: 'sendlane_list',
    }));

    if (data.links?.next) {
      const nextLists = await this.getLists(data.links.next);
      return [...lists, ...nextLists];
    }

    return lists;
  }

  /**
   * Get segments with recursive pagination
   */
  async getSegments(page: string = 'https://api.sendlane.com/v2/segments'): Promise<any[]> {
    const response = await fetch(page, {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    const segments = (data.data || []).map((segment: any) => ({
      integration_id: segment.id,
      title: segment.name,
      type: 'sendlane_segment',
    }));

    if (data.links?.next) {
      const nextSegments = await this.getSegments(data.links.next);
      return [...segments, ...nextSegments];
    }

    return segments;
  }

  /**
   * Update contact with loot link
   */
  async updateContact(email: string, lootLink: string): Promise<any> {
    // Search for contact
    const searchResponse = await fetch(
      `https://api.sendlane.com/v2/contacts/search?email=${encodeURIComponent(email)}`,
      {
        method: 'GET',
        headers: this.headers,
      }
    );

    if (!searchResponse.ok) {
      throw new Error(`Sendlane API error: ${searchResponse.status} ${searchResponse.statusText}`);
    }

    const searchData = await searchResponse.json();
    const contactId = searchData.data?.id;

    if (!contactId) {
      return null;
    }

    // Get custom field ID
    const customFieldId = await this.getCustomFieldId();
    if (!customFieldId) {
      return null;
    }

    // Update contact with custom field
    const updateResponse = await fetch(
      `https://api.sendlane.com/v2/contacts/${contactId}/custom-fields`,
      {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({
          custom_fields: [{ id: customFieldId, value: lootLink }],
        }),
      }
    );

    return updateResponse.ok ? updateResponse.json() : null;
  }

  /**
   * Get custom integrations
   */
  async getCustomIntegrations(): Promise<any[]> {
    const response = await fetch('https://api.sendlane.com/v2/integrations/custom', {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Create custom integration
   */
  async createCustomIntegration(): Promise<any> {
    const body = {
      name: 'Loot',
      url: process.env.FE_MERCHANT_BASE_URL || '',
      default_sync_list: 1,
      emailProfile: 'Shipping',
    };

    const response = await fetch('https://api.sendlane.com/v2/integrations/custom', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    return response.json();
  }

  /**
   * Get custom events for an integration
   */
  async getCustomEvents(integrationToken: string): Promise<any[]> {
    const response = await fetch(
      `https://api.sendlane.com/v2/integrations/custom/${integrationToken}/events`,
      {
        method: 'GET',
        headers: this.headers,
      }
    );

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data.data || [];
  }

  /**
   * Create custom event type
   */
  async createCustomEvent(eventName: string, integrationToken: string): Promise<any> {
    const body = {
      name: eventName,
    };

    const response = await fetch(
      `https://api.sendlane.com/v2/integrations/custom/${integrationToken}/events`,
      {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(body),
      }
    );

    return response.json();
  }

  /**
   * Create custom event webhook (trigger automation)
   */
  async createCustomEventWebhook(
    eventName: string,
    integrationToken: string,
    userEmail: string,
    eventProperties: Record<string, any>
  ): Promise<any> {
    const body = {
      token: integrationToken,
      custom_event: eventName,
      email: userEmail,
      data: eventProperties,
    };

    const response = await fetch('https://api.sendlane.com/v2/tracking/event', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    return response.json();
  }
}
