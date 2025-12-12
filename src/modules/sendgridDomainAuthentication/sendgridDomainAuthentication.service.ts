import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class SendgridDomainAuthenticationService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const auth = await this.fastify.prisma.sendgridDomainAuthentication.findUnique({
      where: { id },
    });

    if (!auth) {
      throw new NotFoundError('SendgridDomainAuthentication', id);
    }

    return auth;
  }

  async list() {
    return this.fastify.prisma.sendgridDomainAuthentication.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.sendgridDomainAuthentication.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const auth = await this.fastify.prisma.sendgridDomainAuthentication.findFirst({
      where: { uuid },
    });

    if (!auth) {
      throw new NotFoundError('SendgridDomainAuthentication', uuid);
    }

    return auth;
  }

  /**
   * Upsert authentication record for a business profile
   */
  async upsertForBusinessProfile(businessProfileId: string, data: { domain?: string; dnsRecords?: any }) {
    const existing = await this.fastify.prisma.sendgridDomainAuthentication.findFirst({
      where: { businessProfileId },
    });

    if (existing) {
      return this.fastify.prisma.sendgridDomainAuthentication.update({
        where: { id: existing.id },
        data: {
          domain: data.domain ?? existing.domain,
          dnsRecords: data.dnsRecords ?? existing.dnsRecords,
        },
      });
    }

    return this.fastify.prisma.sendgridDomainAuthentication.create({
      data: {
        businessProfileId,
        domain: data.domain || null,
        dnsRecords: data.dnsRecords || {},
      },
    });
  }

  /**
   * Mark validation status and webhook info
   */
  async markValidated(id: string, validated: boolean, webhookId?: string, webhookSecret?: string) {
    return this.fastify.prisma.sendgridDomainAuthentication.update({
      where: { id },
      data: {
        validated,
        webhookId: webhookId ?? undefined,
        webhookSecret: webhookSecret ?? undefined,
      },
    });
  }

  /**
   * Update DNS records payload
   */
  async updateDnsRecords(id: string, dnsRecords: any) {
    return this.fastify.prisma.sendgridDomainAuthentication.update({
      where: { id },
      data: {
        dnsRecords,
      },
    });
  }
}

