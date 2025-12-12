import { FastifyInstance } from 'fastify';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { BusinessRelationType } from '@prisma/client';
import { randomUUID } from 'crypto';

export class BusinessRelationService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const businessRelation = await this.fastify.prisma.businessRelation.findUnique({
      where: { id },
    });

    if (!businessRelation) {
      throw new NotFoundError('BusinessRelation', id);
    }

    return businessRelation;
  }

  async list() {
    return this.fastify.prisma.businessRelation.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.businessRelation.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.businessRelation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserAndBusinessProfile(userId: string, businessProfileId: string) {
    const businessRelation = await this.fastify.prisma.businessRelation.findUnique({
      where: {
        userId_businessProfileId: {
          userId,
          businessProfileId,
        },
      },
    });

    if (!businessRelation) {
      throw new NotFoundError('BusinessRelation', `${userId}-${businessProfileId}`);
    }

    return businessRelation;
  }

  /**
   * Create or find business relation
   */
  async createOrFind(params: {
    userId: string;
    businessProfileId: string;
    relationType: string;
    hidden: boolean;
    businessOwner?: boolean;
  }) {
    this.validateRelationType(params.relationType);

    const existing = await this.fastify.prisma.businessRelation.findUnique({
      where: {
        userId_businessProfileId: {
          userId: params.userId,
          businessProfileId: params.businessProfileId,
        },
      },
    });

    if (existing) {
      return existing;
    }

    return this.fastify.prisma.businessRelation.create({
      data: {
        userId: params.userId,
        businessProfileId: params.businessProfileId,
        relationType: params.relationType as BusinessRelationType,
        hidden: params.hidden,
        businessOwner: params.businessOwner ?? false,
        uuid: `br_${randomUUID()}`,
      },
    });
  }

  /**
   * Create with validation
   */
  async create(params: {
    userId: string;
    businessProfileId: string;
    relationType: string;
    hidden?: boolean;
    businessOwner?: boolean;
  }) {
    this.validateRelationType(params.relationType);
    return this.fastify.prisma.businessRelation.create({
      data: {
        userId: params.userId,
        businessProfileId: params.businessProfileId,
        relationType: params.relationType as BusinessRelationType,
        hidden: params.hidden ?? false,
        businessOwner: params.businessOwner ?? false,
        uuid: `br_${randomUUID()}`,
      },
    });
  }

  private validateRelationType(relationType: string) {
    const allowed = Object.values(BusinessRelationType);
    if (!allowed.includes(relationType as BusinessRelationType)) {
      throw new ValidationError(`Invalid relation_type: ${relationType}`);
    }
  }

  /**
   * Get owners (business_owner: true)
   * Mirrors Rails: scope :owners
   */
  async owners(businessProfileId?: string) {
    const where: any = { businessOwner: true };
    if (businessProfileId) {
      where.businessProfileId = businessProfileId;
    }
    return this.fastify.prisma.businessRelation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get admins (relation_type: admin)
   * Mirrors Rails: scope :admins
   */
  async admins(businessProfileId?: string) {
    const where: any = { relationType: 'ADMIN' };
    if (businessProfileId) {
      where.businessProfileId = businessProfileId;
    }
    return this.fastify.prisma.businessRelation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }
}

