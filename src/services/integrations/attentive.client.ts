/**
 * Attentive API Client
 * Handles all Attentive API interactions
 */

export interface AttentiveUser {
  email: string;
  anonymousId?: string;
}

export interface AttentiveDiscount {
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
    emailWebsiteLink: (user: AttentiveUser, options?: { discount?: AttentiveDiscount; withBaseUrl?: boolean }) => string;
  } | null;
}

export class AttentiveClient {
  private headers: Record<string, string>;
  private token: string;

  constructor(token: string) {
    this.token = token;
    this.headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Add custom attributes to user
   */
  async addCustomAttributesToUser(
    user: AttentiveUser,
    lootWalletLink: string,
    lootCustomLinkExtension: string,
    discount?: AttentiveDiscount | null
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
      user: { email: user.email },
      properties: {
        loot_wallet_link: lootWalletLink,
        loot_custom_link_extension: lootCustomLinkExtension,
        loot_id: user.anonymousId || '',
        loot_discount_amount: discount?.amount?.format() || '',
        loot_discount_code: discount?.discountCode || '',
        loot_discount_expiration_date: discount?.expiresAt?.toISOString() || '',
        loot_discount_order_percentage: discount?.orderPercentage || 0,
        loot_extended_expiration_date: extendedExpirationDate,
      },
    };

    const response = await fetch('https://api.attentivemobile.com/v1/attributes/custom', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    return response.json();
  }

  /**
   * Create custom event
   */
  async createCustomEvent(
    email: string,
    eventName: string,
    eventProperties: Record<string, any>,
    discount?: AttentiveDiscount | null,
    user?: AttentiveUser
  ): Promise<any> {
    let lootWalletLink = '';
    let lootCustomLinkExtension = '';
    let extendedExpirationDate = '';

    if (discount && user) {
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

    const discountProperties = discount && user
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
      type: eventName,
      properties: { ...eventProperties, ...discountProperties },
      user: { email },
    };

    const response = await fetch('https://api.attentivemobile.com/v1/events/custom', {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    return response.json();
  }
}
