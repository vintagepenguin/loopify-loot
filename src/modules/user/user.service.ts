import { FastifyInstance } from 'fastify';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

export class UserService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundError('User', id);
    }

    return user;
  }

  async list() {
    return this.fastify.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { uuid },
    });

    if (!user) {
      throw new NotFoundError('User', uuid);
    }

    return user;
  }

  async getByEmail(email: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new NotFoundError('User', email);
    }

    return user;
  }

  async getByAuth0Id(auth0Id: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { auth0Id },
    });

    if (!user) {
      throw new NotFoundError('User', auth0Id);
    }

    return user;
  }

  // ============================================================================
  // Validation Methods
  // ============================================================================

  /**
   * Validate and normalize user attributes
   * Converts Rails before_validation :downcase_attrs
   */
  async validateAndNormalize(user: any) {
    const updates: any = {};

    if (user.email) {
      updates.email = user.email.toLowerCase().trim();
    }

    return updates;
  }

  /**
   * Validate presence of email or mobile phone number
   * Converts Rails validate :validate_presence_email_or_number
   */
  validatePresenceEmailOrNumber(user: any) {
    if (!user.email && !user.mobilePhoneNumber) {
      throw new ValidationError("One is required. Both can't be blank.");
    }
  }

  // ============================================================================
  // Shopify Integration Methods
  // ============================================================================

  /**
   * Find or create user from Shopify customer response
   * Mirrors Rails: User.find_or_create_from_shopify_customer_response
   */
  async findOrCreateFromShopifyCustomerResponse(customerJson: Record<string, any>) {
    const firstName = customerJson.first_name || customerJson['first_name'];
    const rawEmail = customerJson.email;
    const email = rawEmail ? rawEmail.toLowerCase().trim() : undefined;
    const phone = customerJson.phone || customerJson.mobile_phone_number;

    // Must have email or phone
    if (!email && !phone) {
      return null;
    }

    const displayName = firstName || email || phone;

    // Enforce Rails validation: one of email/phone required
    this.validatePresenceEmailOrNumber({ email, mobilePhoneNumber: phone });

    // Try to find existing user by email first
    let user = email
      ? await this.fastify.prisma.user.findUnique({
          where: { email },
        })
      : null;

    // If not found by email, try by phone
    if (!user && phone) {
      user = await this.fastify.prisma.user.findUnique({
        where: { mobilePhoneNumber: phone },
      });
    }

    // Create or find user
    if (!user) {
      const normalizedAttrs = await this.validateAndNormalize({ email });
      user = await this.fastify.prisma.user.upsert({
        where: {
          email: normalizedAttrs.email || email || '',
        },
        create: {
          email: normalizedAttrs.email || email || null,
          mobilePhoneNumber: phone || null,
          oauthProvider: 'shopify',
          displayName: displayName || null,
          uuid: `User_${randomUUID()}`,
        },
        update: {
          // Update phone if provided and not set
          mobilePhoneNumber: phone || undefined,
          // Update display name if not set
          displayName: displayName || undefined,
        },
      });
    } else {
      // Update user if needed
      const updates: any = {};
      if (phone && !user.mobilePhoneNumber) {
        updates.mobilePhoneNumber = phone;
      }
      if (displayName && !user.displayName) {
        updates.displayName = displayName;
      }
      if (email && !user.email) {
        updates.email = email;
      }

      if (Object.keys(updates).length > 0) {
        user = await this.fastify.prisma.user.update({
          where: { id: user.id },
          data: updates,
        });
      }
    }

    return user;
  }

  // ============================================================================
  // Callback Methods
  // ============================================================================

  /**
   * After create callback: check for ben@andcollar.com
   * Converts Rails after_create_commit :check_for_ben
   */
  async checkForBen(userId: string) {
    const user = await this.getById(userId);
    if (user.email !== 'ben@andcollar.com') {
      return;
    }

    // Create business relation service instance
    const { BusinessRelationService } = await import('../businessRelation/businessRelation.service');
    const businessRelationService = new BusinessRelationService(this.fastify);

    // 108 is &Collar's business profile id
    const businessProfile108 = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: '108' },
    });
    if (businessProfile108) {
      try {
        await businessRelationService.createOrFind({
          userId: user.id,
          businessProfileId: businessProfile108.id,
          relationType: 'ADMIN',
          hidden: false,
        });
      } catch (error) {
        this.fastify.log.error({ error, userId, businessProfileId: '108' }, 'Error creating business relation for ben');
      }
    }

    // 110 is Flight's business profile id
    const businessProfile110 = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: '110' },
    });
    if (businessProfile110) {
      try {
        await businessRelationService.createOrFind({
          userId: user.id,
          businessProfileId: businessProfile110.id,
          relationType: 'ADMIN',
          hidden: false,
        });
      } catch (error) {
        this.fastify.log.error({ error, userId, businessProfileId: '110' }, 'Error creating business relation for ben');
      }
    }
  }

  // ============================================================================
  // Instance Methods
  // ============================================================================

  /**
   * Accept terms of service
   */
  async acceptTerms(userId: string) {
    const user = await this.fastify.prisma.user.update({
      where: { id: userId },
      data: { tosAcceptedAt: new Date() },
    });

    return user;
  }

  /**
   * Get or create anonymous ID (ViewOnlyUser UUID)
   */
  async anonymousId(userId: string): Promise<string> {
    const viewOnlyUsers = await this.fastify.prisma.viewOnlyUser.findMany({
      where: { userId },
      take: 1,
    });

    if (viewOnlyUsers.length > 0) {
      return viewOnlyUsers[0].uuid;
    }

    // Create new ViewOnlyUser
    const viewOnlyUser = await this.fastify.prisma.viewOnlyUser.create({
      data: {
        userId,
        uuid: `vou_${randomUUID()}`,
      },
    });

    return viewOnlyUser.uuid;
  }

  /**
   * Close user account
   */
  async close(userId: string) {
    const user = await this.getById(userId);
    if (user.closedAt) {
      return user; // Already closed
    }

    // Queue avatar removal worker if avatar exists
    if (user.avatarUrl) {
      try {
        const fileName = `avatars/${user.avatarUrl.split('/').pop()}`;
        // Note: This would queue RemoveFileFromGoogleWorker
        // For now, just log it
        this.fastify.log.info({ userId, fileName }, 'Queue avatar removal from Google Cloud');
      } catch (error) {
        this.fastify.log.debug({ error, avatarUrl: user.avatarUrl }, 'Avatar removal error');
      }
    }

    // Queue magic close email
    await this.sendMagicCloseEmail(userId);

    // Update user and related records in transaction
    const closedAttrs = this.closedAttributes();
    const closedUser = await this.fastify.prisma.$transaction(async (tx) => {
      // Update all shopify_orders with this email
      if (user.email) {
        await tx.shopifyOrder.updateMany({
          where: { email: user.email },
          data: { email: closedAttrs.email },
        });
      }

      // Update user
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          displayName: closedAttrs.displayName,
          email: closedAttrs.email,
          issuer: closedAttrs.issuer,
          publicAddress: closedAttrs.publicAddress,
          avatarUrl: closedAttrs.avatarUrl,
          settings: closedAttrs.settings as any,
          paymentPreferences: closedAttrs.paymentPreferences as any,
          closedAt: closedAttrs.closedAt,
          isActive: closedAttrs.isActive,
          bio: closedAttrs.bio,
        },
      });

      // Destroy all business relations
      await tx.businessRelation.deleteMany({
        where: { userId },
      });

      return updatedUser;
    });

    return closedUser;
  }

  /**
   * Get first name from shopify user for given store
   */
  async firstName(userId: string, shopifyStoreId: string): Promise<string | null> {
    const shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
      where: {
        userId,
        shopifyStoreId,
      },
    });

    return shopifyUser?.firstName || null;
  }

  /**
   * Get first name or email fallback
   */
  async firstNameOrEmail(userId: string, shopifyStoreId: string): Promise<string | null> {
    const firstName = await this.firstName(userId, shopifyStoreId);
    if (firstName) {
      return firstName;
    }

    const user = await this.getById(userId);
    return user.email;
  }

  /**
   * Generate UUID with 'User' prefix
   */
  generateUuid(): string {
    const uuid = randomUUID();
    const timestamp = Math.floor(Date.now() / 1000).toString(36);
    return `User_${uuid}-${timestamp}`;
  }

  /**
   * Hash for data request
   */
  async hashForDataRequest(userId: string) {
    const user = await this.getById(userId);
    return {
      id: user.uuid,
      email: user.email,
      mobile_phone_number: user.mobilePhoneNumber,
      created_at: user.createdAt,
    };
  }

  /**
   * Generate JWT token for authentication
   */
  async jwt(userId: string): Promise<string> {
    const user = await this.getById(userId);
    const secret = process.env.JWT_SECRET || process.env.SECRET_KEY_BASE || 'default-secret-key';
    const now = Math.floor(Date.now() / 1000);
    const exp = now + 10 * 60; // 10 minutes from now

    const payload = {
      sub: user.uuid,
      iat: now,
      aud: 'Staq',
      exp,
    };

    return jwt.sign(payload, secret, { algorithm: 'HS256' });
  }

  /**
   * Get outstanding discount redemption
   */
  async outstandingDiscountRedemption(userId: string, businessProfileId: string) {
    const now = new Date();
    await this.getById(userId); // Verify user exists

    // Complex query: discounts where user_id matches OR discount_users.user_id matches
    // AND airdropped=false, redeemed_at=null, expires_at >= now, deleted_in_external_platform=false
    const discounts = await this.fastify.prisma.discount.findMany({
      where: {
        businessProfileId,
        airdropped: false,
        redeemedAt: null,
        expiresAt: {
          gte: now,
        },
        deletedInExternalPlatform: false,
        OR: [
          { userId },
          {
            // Note: discount_users relation not in schema, would need to join through
            // For now, check direct userId
          },
        ],
      },
    });

    // Filter by discount_users if that relation exists
    // This is a simplified version - full implementation would need discount_users table
    return discounts.filter((d) => d.userId === userId);
  }

  /**
   * Get soonest expiring discount
   */
  async soonestExpiringDiscount(userId: string, businessProfileId: string) {
    const now = new Date();
    await this.getById(userId); // Verify user exists

    const discounts = await this.fastify.prisma.discount.findMany({
      where: {
        userId,
        businessProfileId,
        expiresAt: {
          gte: now,
        },
        // Note: discount_redeemed_at check would need discount_users relation
      },
      orderBy: {
        expiresAt: 'asc',
      },
      take: 1,
    });

    return discounts[0] || null;
  }

  /**
   * Send magic close email
   */
  async sendMagicCloseEmail(userId: string) {
    const user = await this.getById(userId);
    if (!user.email) {
      return;
    }

    // Note: This would queue SendEmailWorker
    // For now, just log it
    this.fastify.log.info({ userId, email: user.email }, 'Queue magic close email');
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(userId: string) {
    const user = await this.getById(userId);
    if (!user.email) {
      return;
    }

    // Note: This would queue SendEmailWorker
    // For now, just log it
    this.fastify.log.info({ userId, email: user.email }, 'Queue welcome email');
  }

  /**
   * Check if user is unsubscribed
   */
  async unsubscribed(userId: string, businessProfileId: string): Promise<boolean> {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile?.shopifyStore) {
      return true; // Default to true if shopify store missing
    }

    const shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
      where: {
        userId,
        shopifyStoreId: businessProfile.shopifyStore.id,
      },
    });

    // Default to true if shopifyUser is missing
    return shopifyUser?.emailOptedOut ?? true;
  }

  /**
   * Get free return orders
   */
  async getFreeReturnOrders(userId: string, businessProfileId: string) {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: {
              include: {
                shopifyProduct: true,
              },
            },
          },
        },
      },
    });

    if (!businessProfile?.shopifyStore?.shopifyUpsellProduct) {
      return [];
    }

    const returnWindow = businessProfile.shopifyStore.shopifyUpsellProduct.returnWindow;
    if (!returnWindow) {
      return [];
    }

    // Calculate return start window
    const returnStartWindow = new Date();
    returnStartWindow.setDate(returnStartWindow.getDate() - returnWindow);

    // Query orders with free_return_included=true within return window
    const orders = await this.fastify.prisma.order.findMany({
      where: {
        userId,
        businessProfileId,
        freeReturnIncluded: true,
        createdAt: {
          gte: returnStartWindow,
        },
      },
    });

    return orders;
  }

  // ============================================================================
  // Scope/Class Methods
  // ============================================================================

  /**
   * Get one-time purchasers (users with exactly 1 order for business profile)
   */
  async oneTimePurchasers(businessProfileId?: string): Promise<any[]> {
    const orders = await this.fastify.prisma.order.groupBy({
      by: ['userId'],
      where: businessProfileId
        ? {
            businessProfileId,
            userId: { not: null },
          }
        : {
            userId: { not: null },
          },
      _count: {
        id: true,
      },
    });

    const oneTimeUserIds = orders
      .filter((o) => o._count.id === 1)
      .map((o) => o.userId)
      .filter((id): id is string => id !== null);

    if (oneTimeUserIds.length === 0) {
      return [];
    }

    return this.fastify.prisma.user.findMany({
      where: {
        id: { in: oneTimeUserIds },
      },
    });
  }

  /**
   * Find or create user from Shopify customer response
   */
  async findOrCreateFromShopifyCustomerResponse(customerJson: any) {
    const firstName = customerJson.first_name?.trim() || null;
    const email = customerJson.email?.toLowerCase().trim() || null;
    const phone = customerJson.phone?.trim() || null;
    const displayName = firstName || email || phone;

    if (!email && !phone) {
      return null;
    }

    let user = null;

    // Try to find by email first
    if (email) {
      try {
        user = await this.getByEmail(email);
      } catch (error) {
        // User not found, continue
        user = null;
      }
    }

    // Try to find by phone if not found
    if (!user && phone) {
      const foundUser = await this.fastify.prisma.user.findUnique({
        where: { mobilePhoneNumber: phone },
      });
      user = foundUser;
    }

    // Create if not found
    if (!user) {
      user = await this.fastify.prisma.user.create({
        data: {
          email: email || undefined,
          mobilePhoneNumber: phone || undefined,
          oauthProvider: 'shopify',
          displayName: displayName || undefined,
          uuid: this.generateUuid(),
        },
      });
    }

    return user;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Get closed user attributes
   */
  private closedAttributes() {
    const uuid = nanoid(8);
    return {
      displayName: 'Deleted User',
      email: `closed@${uuid}.com`,
      issuer: `clsd-${uuid}`,
      publicAddress: `clsd-${uuid}`,
      avatarUrl: null,
      settings: null,
      paymentPreferences: null,
      closedAt: new Date(),
      isActive: false,
      bio: '',
    };
  }
}
