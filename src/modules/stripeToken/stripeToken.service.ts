import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class StripeTokenService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const token = await this.fastify.prisma.stripeToken.findUnique({
      where: { id },
    });

    if (!token) {
      throw new NotFoundError('StripeToken', id);
    }

    return token;
  }

  async list() {
    return this.fastify.prisma.stripeToken.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    const token = await this.fastify.prisma.stripeToken.findUnique({
      where: { businessProfileId },
    });

    if (!token) {
      throw new NotFoundError('StripeToken', businessProfileId);
    }

    return token;
  }

  /**
   * Upsert token for a business profile with basic validation
   */
  async upsertForBusinessProfile(params: {
    businessProfileId: string;
    token: string;
    cardType?: string | null;
    lastFour?: string | null;
    cardExpiration?: string | null;
  }) {
    const { businessProfileId, token, cardType, lastFour, cardExpiration } = params;
    if (!businessProfileId) throw new Error('businessProfileId is required');
    if (!token) throw new Error('token is required');

    const existing = await this.fastify.prisma.stripeToken.findUnique({
      where: { businessProfileId },
    });

    if (existing) {
      return this.fastify.prisma.stripeToken.update({
        where: { id: existing.id },
        data: { token, cardType, lastFour, cardExpiration },
      });
    }

    return this.fastify.prisma.stripeToken.create({
      data: { businessProfileId, token, cardType, lastFour, cardExpiration },
    });
  }
}

