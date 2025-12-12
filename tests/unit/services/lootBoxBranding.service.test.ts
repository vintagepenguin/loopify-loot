import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { LootBoxBrandingService } from '../../../src/modules/lootBoxBranding/lootBoxBranding.service';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));

describe('LootBoxBrandingService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let service: LootBoxBrandingService;

  beforeEach(async () => {
    try {
      prisma = getTestPrisma();
      app = await buildTestApp({ prisma });
      service = new LootBoxBrandingService(app);
      await cleanupDatabase(prisma);
    } catch (error: any) {
      if (error?.message?.includes('DATABASE_URL')) {
        throw new Error(
          'DATABASE_URL or DATABASE_URL_TEST must be set for tests.\n' +
          'Please set DATABASE_URL in your .env file or set DATABASE_URL_TEST environment variable.'
        );
      }
      throw error;
    }
  });

  afterEach(async () => {
    try {
      await cleanupDatabase(prisma);
    } catch (error) {
      // Ignore cleanup errors
    }
    try {
      if (app) {
        await closeTestApp(app);
      }
    } catch (error) {
      // Ignore close errors
    }
  });

  afterEach(async () => {
    try {
      await disconnectTestPrisma();
    } catch (error) {
      // Ignore disconnect errors
    }
  });

  describe('colors', () => {
    it('should return correct color hash structure', () => {
      const branding = {
        checkBoxColor: '#000000',
        bodyTextColor: '#333333',
        borderColor: '#666666',
        buttonBorderColor: '#999999',
        buttonBorderHoverColor: '#aaaaaa',
        buttonColor: '#bbbbbb',
        buttonHoverColor: '#cccccc',
        buttonTextColor: '#dddddd',
        buttonTextHoverColor: '#eeeeee',
        primaryColor: '#ffffff',
        secondaryColor: '#f0f0f0',
        dividerColor: '#e0e0e0',
        headerTextColor: '#d0d0d0',
      };

      const result = service.colors(branding);

      expect(result).toEqual({
        checkBoxColor: '#000000',
        bodyTextColor: '#333333',
        borderColor: '#666666',
        buttonBorderColor: '#999999',
        buttonBorderHoverColor: '#aaaaaa',
        buttonColor: '#bbbbbb',
        buttonHoverColor: '#cccccc',
        buttonTextColor: '#dddddd',
        buttonTextHoverColor: '#eeeeee',
        primaryColor: '#ffffff',
        secondaryColor: '#f0f0f0',
        dividerColor: '#e0e0e0',
        headerTextColor: '#d0d0d0',
      });
    });

    it('should handle null/undefined values', () => {
      const branding = {
        checkBoxColor: null,
        bodyTextColor: undefined,
        borderColor: '#666666',
      };

      const result = service.colors(branding as any);

      expect(result.checkBoxColor).toBeNull();
      expect(result.bodyTextColor).toBeUndefined();
      expect(result.borderColor).toBe('#666666');
    });
  });

  describe('fonts', () => {
    it('should return correct font hash structure', () => {
      const branding = {
        headerFontFamilyName: 'Arial',
        headerFontFamilySrc: 'url(arial.woff)',
        bodyFontFamilyName: 'Helvetica',
        bodyFontFamilySrc: 'url(helvetica.woff)',
        fallbackFontFamily: 'sans-serif',
      };

      const result = service.fonts(branding);

      expect(result).toEqual({
        headerFontFamilyName: 'Arial',
        headerFontFamilySrc: 'url(arial.woff)',
        bodyFontFamilyName: 'Helvetica',
        bodyFontFamilySrc: 'url(helvetica.woff)',
        fallbackFontFamily: 'sans-serif',
      });
    });

    it('should handle null/undefined values', () => {
      const branding = {
        headerFontFamilyName: null,
        bodyFontFamilyName: undefined,
        fallbackFontFamily: 'sans-serif',
      };

      const result = service.fonts(branding as any);

      expect(result.headerFontFamilyName).toBeNull();
      expect(result.bodyFontFamilyName).toBeUndefined();
      expect(result.fallbackFontFamily).toBe('sans-serif');
    });
  });

  describe('styles', () => {
    it('should return correct style hash structure', () => {
      const branding = {
        bodyTextFontSize: '16px',
        bodyTextFontWeight: '400',
        bodyTextTransform: 'none',
        buttonTextFontSize: '14px',
        buttonTextFontWeight: '600',
        buttonTextTransform: 'uppercase',
        headerTextFontSize: '24px',
        headerTextFontWeight: '700',
        headerTextTransform: 'capitalize',
        borderWidth: '1px',
        buttonBorderWidth: '2px',
        buttonBorderRadius: '4px',
        borderRadius: '8px',
      };

      const result = service.styles(branding);

      expect(result).toEqual({
        bodyTextFontSize: '16px',
        bodyTextFontWeight: '400',
        bodyTextTransform: 'none',
        buttonTextFontSize: '14px',
        buttonTextFontWeight: '600',
        buttonTextTransform: 'uppercase',
        headerTextFontSize: '24px',
        headerTextFontWeight: '700',
        headerTextTransform: 'capitalize',
        borderWidth: '1px',
        buttonBorderWidth: '2px',
        buttonBorderRadius: '4px',
        borderRadius: '8px',
      });
    });

    it('should handle null/undefined values', () => {
      const branding = {
        bodyTextFontSize: null,
        buttonTextFontSize: undefined,
        borderRadius: '8px',
      };

      const result = service.styles(branding as any);

      expect(result.bodyTextFontSize).toBeNull();
      expect(result.buttonTextFontSize).toBeUndefined();
      expect(result.borderRadius).toBe('8px');
    });
  });
});

