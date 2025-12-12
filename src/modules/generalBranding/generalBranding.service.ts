import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class GeneralBrandingService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const branding = await this.fastify.prisma.generalBranding.findUnique({
      where: { id },
    });

    if (!branding) {
      throw new NotFoundError('GeneralBranding', id);
    }

    return branding;
  }

  async list() {
    return this.fastify.prisma.generalBranding.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.generalBranding.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileIdAndName(businessProfileId: string, name: string) {
    const branding = await this.fastify.prisma.generalBranding.findUnique({
      where: {
        businessProfileId_name: {
          businessProfileId,
          name,
        },
      },
    });

    if (!branding) {
      throw new NotFoundError('GeneralBranding', `${businessProfileId}-${name}`);
    }

    return branding;
  }

  async upsert(businessProfileId: string, name: string, data: any) {
    const existing = await this.fastify.prisma.generalBranding.findUnique({
      where: {
        businessProfileId_name: {
          businessProfileId,
          name,
        },
      },
    });
    if (existing) {
      return this.fastify.prisma.generalBranding.update({
        where: { id: existing.id },
        data,
      });
    }
    return this.fastify.prisma.generalBranding.create({
      data: { ...data, businessProfileId, name },
    });
  }
}

