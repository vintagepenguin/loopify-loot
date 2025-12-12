/**
 * Postscript REST API Client
 * Handles all Postscript API interactions
 */

export interface PostscriptBusinessProfile {
  id: string;
  postscriptToken: string | null;
}

export interface PostscriptUser {
  email: string;
  mobilePhoneNumber?: string | null;
  anonymousId?: string;
}

export interface PostscriptDiscount {
  id?: string;
  discountCode?: string;
  expiresAt?: Date;
  extendedAt?: Date | null;
  amount?: { format: () => string; getCents: () => number } | null;
  orderPercentage?: number | null;
  initiator?: {
    id?: string;
    shopifyDiscountConfiguration?: {
      extendDiscountDays?: number | null;
    };
  } | null;
  businessProfile?: {
    extendDiscountDays?: number | null;
    emailWebsiteLink: (user: PostscriptUser, options?: { discount?: PostscriptDiscount; withBaseUrl?: boolean }) => string;
  } | null;
}

export class PostscriptClient {
  private headers: Record<string, string>;
  private businessProfile: PostscriptBusinessProfile;

  constructor(businessProfile: PostscriptBusinessProfile) {
    if (!businessProfile.postscriptToken) {
      throw new Error('Postscript token is required');
    }

    this.businessProfile = businessProfile;
    this.headers = {
      'content-type': 'application/json',
      accept: 'application/json',
      Authorization: `Bearer ${businessProfile.postscriptToken}`,
    };
  }

  /**
   * Verify identity (check API key validity)
   */
  async verifyIdentity(postscriptToken: string): Promise<number> {
    const response = await fetch('https://api.postscript.io/api/v2/me', {
      method: 'GET',
      headers: {
        ...this.headers,
        Authorization: `Bearer ${postscriptToken}`,
      },
    });

    if (response.status >= 400) {
      throw new Error(`Error verifying postscript identity: ${response.status}`);
    }

    return response.status;
  }

  /**
   * Get subscriber ID by email or phone
   */
  async getSubscriberIdByEmailOrPhone(email?: string | null, phone?: string | null): Promise<string | null> {
    if (!email && !phone) {
      return null;
    }

    if (email) {
      const response = await this.getSubscriberByEmail(email);
      const subscriberId = response?.subscribers?.[0]?.id;
      if (subscriberId) {
        return subscriberId;
      }
    }

    if (phone) {
      const response = await this.getSubscriberByPhone(phone);
      return response?.subscribers?.[0]?.id || null;
    }

    return null;
  }

  /**
   * Add properties to subscriber
   */
  async addPropertiesToSubscriber(subscriberId: string, properties: Record<string, any>): Promise<string> {
    const response = await fetch(`https://api.postscript.io/api/v2/subscribers/${subscriberId}`, {
      method: 'PATCH',
      headers: this.headers,
      body: JSON.stringify({ properties }),
    });

    if (response.status >= 400) {
      throw new Error(`${response.status} error adding properties to postscript subscriber`);
    }

    const data = await response.json();
    return data.id;
  }

  /**
   * Create custom event
   */
  async createCustomEvent(
    subscriberId: string,
    user: PostscriptUser,
    eventName: string,
    eventProperties: Record<string, any>,
    discount?: PostscriptDiscount | null
  ): Promise<any> {
    let lootWalletLink = '';
    let lootCustomLinkExtension = '';
    let extendedExpirationDate = '';

    if (discount) {
      if (discount.businessProfile) {
        lootWalletLink = discount.businessProfile.emailWebsiteLink(user, { discount, withBaseUrl: true });
        lootCustomLinkExtension = discount.businessProfile.emailWebsiteLink(user, { discount, withBaseUrl: false });
      }

      // Calculate extended expiration date
      if (
        discount.initiator?.shopifyDiscountConfiguration?.extendDiscountDays &&
        discount.initiator.shopifyDiscountConfiguration.extendDiscountDays > 0 &&
        !discount.extendedAt
      ) {
        const extendDays = discount.initiator.shopifyDiscountConfiguration.extendDiscountDays;
        extendedExpirationDate = new Date(
          discount.expiresAt!.getTime() + extendDays * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (discount.businessProfile?.extendDiscountDays && discount.businessProfile.extendDiscountDays > 0 && !discount.extendedAt) {
        const extendDays = discount.businessProfile.extendDiscountDays;
        extendedExpirationDate = new Date(
          discount.expiresAt!.getTime() + extendDays * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (discount.extendedAt) {
        extendedExpirationDate = discount.expiresAt?.toISOString() || '';
      }
    }

    const discountProperties = discount
      ? {
          loot_wallet_link: lootWalletLink,
          loot_custom_link_extension: lootCustomLinkExtension,
          loot_id: user.anonymousId || '',
          loot_discount_amount: discount.amount?.format() || '',
          loot_discount_code: discount.discountCode || '',
          loot_discount_expiration_date: discount.expiresAt?.toISOString() || '',
          loot_discount_order_percentage: discount.orderPercentage || 0,
          loot_extended_expiration_date: extendedExpirationDate,
        }
      : {};

    const properties = { ...eventProperties, ...discountProperties };
    const body = {
      type: eventName.replace(/\s+/g, '_'),
      subscriber_id: subscriberId,
      properties,
    };

    const response = await fetch('https://api.postscript.io/api/v2/events', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    if (response.status >= 400) {
      throw new Error(`${response.status} error creating custom event`);
    }

    return response.json();
  }

  /**
   * Get subscriber by email (private)
   */
  private async getSubscriberByEmail(email: string): Promise<any> {
    const encodedEmail = encodeURIComponent(email);
    const response = await fetch(
      `https://api.postscript.io/api/v2/subscribers?email__contains=${encodedEmail}`,
      {
        method: 'GET',
        headers: this.headers,
      }
    );

    if (response.status >= 400) {
      throw new Error(`${response.status} error retrieving postscript subscriber by email`);
    }

    return response.json();
  }

  /**
   * Get subscriber by phone (private)
   */
  private async getSubscriberByPhone(phone: string): Promise<any> {
    const response = await fetch(
      `https://api.postscript.io/api/v2/subscribers?phone_number__contains=${phone}`,
      {
        method: 'GET',
        headers: this.headers,
      }
    );

    if (response.status >= 400) {
      throw new Error(`${response.status} error retrieving postscript subscriber by phone number`);
    }

    return response.json();
  }
}
