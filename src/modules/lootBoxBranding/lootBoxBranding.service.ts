import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class LootBoxBrandingService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const branding = await this.fastify.prisma.lootBoxBranding.findUnique({
      where: { id },
    });

    if (!branding) {
      throw new NotFoundError('LootBoxBranding', id);
    }

    return branding;
  }

  async list() {
    return this.fastify.prisma.lootBoxBranding.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.lootBoxBranding.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async upsert(businessProfileId: string, data: any) {
    const existing = await this.fastify.prisma.lootBoxBranding.findFirst({
      where: { businessProfileId },
      orderBy: { createdAt: 'asc' },
    });
    if (existing) {
      return this.fastify.prisma.lootBoxBranding.update({
        where: { id: existing.id },
        data,
      });
    }
    return this.fastify.prisma.lootBoxBranding.create({
      data: { ...data, businessProfileId },
    });
  }

  /**
   * Get colors hash
   * Mirrors Rails: colors
   * Returns hash of all color fields
   */
  colors(lootBoxBranding: any) {
    return {
      checkBoxColor: lootBoxBranding.checkBoxColor,
      bodyTextColor: lootBoxBranding.bodyTextColor,
      borderColor: lootBoxBranding.borderColor,
      buttonBorderColor: lootBoxBranding.buttonBorderColor,
      buttonBorderHoverColor: lootBoxBranding.buttonBorderHoverColor,
      buttonColor: lootBoxBranding.buttonColor,
      buttonHoverColor: lootBoxBranding.buttonHoverColor,
      buttonTextColor: lootBoxBranding.buttonTextColor,
      buttonTextHoverColor: lootBoxBranding.buttonTextHoverColor,
      primaryColor: lootBoxBranding.primaryColor,
      secondaryColor: lootBoxBranding.secondaryColor,
      dividerColor: lootBoxBranding.dividerColor,
      headerTextColor: lootBoxBranding.headerTextColor,
    };
  }

  /**
   * Get fonts hash
   * Mirrors Rails: fonts
   * Returns hash of all font fields
   */
  fonts(lootBoxBranding: any) {
    return {
      headerFontFamilyName: lootBoxBranding.headerFontFamilyName,
      headerFontFamilySrc: lootBoxBranding.headerFontFamilySrc,
      bodyFontFamilyName: lootBoxBranding.bodyFontFamilyName,
      bodyFontFamilySrc: lootBoxBranding.bodyFontFamilySrc,
      fallbackFontFamily: lootBoxBranding.fallbackFontFamily,
    };
  }

  /**
   * Get styles hash
   * Mirrors Rails: styles
   * Returns hash of all style fields
   */
  styles(lootBoxBranding: any) {
    return {
      bodyTextFontSize: lootBoxBranding.bodyTextFontSize,
      bodyTextFontWeight: lootBoxBranding.bodyTextFontWeight,
      bodyTextTransform: lootBoxBranding.bodyTextTransform,
      buttonTextFontSize: lootBoxBranding.buttonTextFontSize,
      buttonTextFontWeight: lootBoxBranding.buttonTextFontWeight,
      buttonTextTransform: lootBoxBranding.buttonTextTransform,
      headerTextFontSize: lootBoxBranding.headerTextFontSize,
      headerTextFontWeight: lootBoxBranding.headerTextFontWeight,
      headerTextTransform: lootBoxBranding.headerTextTransform,
      borderWidth: lootBoxBranding.borderWidth,
      buttonBorderWidth: lootBoxBranding.buttonBorderWidth,
      buttonBorderRadius: lootBoxBranding.buttonBorderRadius,
      borderRadius: lootBoxBranding.borderRadius,
    };
  }
}

