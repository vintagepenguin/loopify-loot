import { vi } from 'vitest';
import { Job } from 'bullmq';
import Redis from 'ioredis';
import { ShopifyGraphQLClient } from '../../src/services/shopify/graphql.client';

/**
 * Mock utilities for external services and dependencies
 */

/**
 * Create a mock BullMQ Job
 */
export function createMockJob<T = any>(data: T, overrides: Partial<Job> = {}): Job {
  return {
    id: 'test-job-id',
    name: 'test-job',
    data,
    queueName: 'test-queue',
    attemptsMade: 0,
    timestamp: Date.now(),
    processedOn: undefined,
    finishedOn: undefined,
    failedReason: undefined,
    stacktrace: undefined,
    returnvalue: undefined,
    opts: {},
    progress: () => Promise.resolve(),
    updateProgress: () => Promise.resolve(),
    updateData: () => Promise.resolve(),
    remove: () => Promise.resolve(),
    retry: () => Promise.resolve(),
    promote: () => Promise.resolve(),
    discard: () => Promise.resolve(),
    moveToCompleted: () => Promise.resolve(),
    moveToFailed: () => Promise.resolve(),
    ...overrides,
  } as Job;
}

/**
 * Create a mock Redis instance
 */
export function createMockRedis(): Redis {
  const store = new Map<string, string>();

  return {
    ping: vi.fn(async () => 'PONG'),
    get: vi.fn(async (key: string) => store.get(key) || null),
    set: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
      return 'OK';
    }),
    del: vi.fn(async (key: string) => {
      const existed = store.has(key);
      store.delete(key);
      return existed ? 1 : 0;
    }),
    quit: vi.fn(async () => 'OK'),
    disconnect: vi.fn(async () => {}),
    on: vi.fn(),
    off: vi.fn(),
    once: vi.fn(),
  } as unknown as Redis;
}

/**
 * Create a mock Shopify GraphQL Client
 */
export function createMockShopifyGraphQLClient(): any {
  return {
    discounts: {
      updateDiscountCombinesWith: vi.fn(async () => ({
        data: {
          discountCodeBasicUpdate: {
            codeDiscountNode: {
              id: 'gid://shopify/DiscountCodeNode/123',
            },
            userErrors: [],
          },
        },
      })),
      createDiscount: vi.fn(async () => ({
        data: {
          discountCreate: {
            codeDiscountNode: {
              id: 'gid://shopify/DiscountCodeNode/123',
            },
            userErrors: [],
          },
        },
      })),
      deleteDiscount: vi.fn(async () => ({
        data: {
          discountDelete: {
            deletedCodeDiscountNodeId: 'gid://shopify/DiscountCodeNode/123',
            userErrors: [],
          },
        },
      })),
    },
    products: {
      getProductByGid: vi.fn(async () => ({
        data: {
          product: {
            id: 'gid://shopify/Product/123',
            title: 'Test Product',
            status: 'ACTIVE',
          },
        },
      })),
      getProductVariantInformation: vi.fn(async () => ({
        data: {
          productVariant: {
            id: 'gid://shopify/ProductVariant/123',
            inventoryItem: {
              inventoryLevels: {
                edges: [],
              },
            },
          },
        },
      })),
    },
    stores: {
      getStore: vi.fn(async () => ({
        data: {
          shop: {
            id: 'gid://shopify/Shop/123',
            name: 'Test Store',
          },
        },
      })),
    },
  };
}

/**
 * Create a mock BullMQ Queue
 */
export function createMockQueue() {
  return {
    add: vi.fn(async () => ({
      id: 'test-job-id',
      name: 'test-job',
      data: {},
    })),
    getJob: vi.fn(async () => null),
    getJobs: vi.fn(async () => []),
    clean: vi.fn(async () => []),
    close: vi.fn(async () => {}),
    pause: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    getWaiting: vi.fn(async () => []),
    getActive: vi.fn(async () => []),
    getCompleted: vi.fn(async () => []),
    getFailed: vi.fn(async () => []),
    getDelayed: vi.fn(async () => []),
  };
}

/**
 * Mock logger
 */
export const mockLogger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  debug: vi.fn(),
  trace: vi.fn(),
};

/**
 * Reset all mocks
 */
export function resetMocks(): void {
  vi.clearAllMocks();
}

