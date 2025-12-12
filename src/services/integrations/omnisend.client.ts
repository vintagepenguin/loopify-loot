/**
 * Omnisend API Client
 * Handles all Omnisend API interactions
 */

export interface OmnisendUser {
  email: string;
  anonymousId?: string;
}

export interface OmnisendDiscount {
  id?: string;
  discountCode?: string;
  expiresAt?: Date;
  extendedAt?: Date | null;
  amount?: { format: () => string } | null;
  orderPercentage?: number | null;
  initiator?: {
    shopifyDiscountConfiguration?: {
      extendDiscountDays?: number | null;
    };
  } | null;
  businessProfile?: {
    extendDiscountDays?: number | null;
    emailWebsiteLink: (user: OmnisendUser, options?: { discount?: OmnisendDiscount }) => string;
  } | null;
}

export class OmnisendClient {
  private headers: Record<string, string>;
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.headers = {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Add properties to contact
   */
  async addPropertiesToContact(
    contactId: string,
    user: OmnisendUser,
    lootLink: string,
    discount?: OmnisendDiscount | null
  ): Promise<any> {
    let extendedExpirationDate = '';

    if (discount) {
      if (
        discount.initiator?.shopifyDiscountConfiguration?.extendDiscountDays &&
        discount.initiator.shopifyDiscountConfiguration.extendDiscountDays > 0 &&
        !discount.extendedAt
      ) {
        const extendDays = discount.initiator.shopifyDiscountConfiguration.extendDiscountDays;
        extendedExpirationDate = new Date(
          discount.expiresAt!.getTime() + extendDays * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (
        discount.businessProfile?.extendDiscountDays &&
        discount.businessProfile.extendDiscountDays > 0 &&
        !discount.extendedAt
      ) {
        const extendDays = discount.businessProfile.extendDiscountDays;
        extendedExpirationDate = new Date(
          discount.expiresAt!.getTime() + extendDays * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (discount.extendedAt) {
        extendedExpirationDate = discount.expiresAt?.toISOString() || '';
      }
    }

    const body = {
      customProperties: {
        loot_link: lootLink,
        loot_id: user.anonymousId || '',
        loot_discount_amount: discount?.amount?.format() || '',
        loot_discount_code: discount?.discountCode || '',
        loot_discount_expiration_date: discount?.expiresAt?.toISOString() || '',
        loot_discount_order_percentage: discount?.orderPercentage || 0,
        loot_extended_expiration_date: extendedExpirationDate,
      },
    };

    const response = await fetch(`https://api.omnisend.com/v5/contacts/${contactId}`, {
      method: 'PATCH',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    return response.json();
  }

  /**
   * Get contact ID by email
   */
  async getContactIdByEmail(email: string): Promise<string | null> {
    const response = await this.getContactByEmail(email);
    const contact = response.contacts?.[0];
    return contact?.contactID || null;
  }

  /**
   * Get contact by email
   */
  async getContactByEmail(email: string): Promise<any> {
    const url = new URL('https://api.omnisend.com/v5/contacts');
    url.searchParams.set('email', email);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.headers,
    });

    return response.json();
  }

  /**
   * Create custom event
   */
  async createCustomEvent(
    user: OmnisendUser,
    eventName: string,
    eventProperties: Record<string, any>,
    discount?: OmnisendDiscount | null
  ): Promise<any> {
    let lootWalletLink = '';
    let lootCustomLinkExtension = '';
    let extendedExpirationDate = '';

    if (discount) {
      if (discount.businessProfile) {
        lootWalletLink = discount.businessProfile.emailWebsiteLink(user, { discount });
        lootCustomLinkExtension = discount.businessProfile.emailWebsiteLink(user, { discount });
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
      } else if (
        discount.businessProfile?.extendDiscountDays &&
        discount.businessProfile.extendDiscountDays > 0 &&
        !discount.extendedAt
      ) {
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

    const body = {
      contact: {
        email: user.email,
      },
      eventName: eventName,
      properties: { ...eventProperties, ...discountProperties },
      origin: 'Loot',
    };

    const response = await fetch('https://api.omnisend.com/v5/events', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    return response.json();
  }
}
