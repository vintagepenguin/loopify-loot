/**
 * Smoke test to verify the test infrastructure is working
 * This test doesn't require a database and can run immediately
 */
import { describe, it, expect } from 'vitest';
import { createMockJob, createMockRedis, createMockShopifyGraphQLClient } from '../utils/mocks';
import { generateTestId } from './test-db';

describe('Test Infrastructure Smoke Tests', () => {
  it('should be able to import test utilities', () => {
    expect(createMockJob).toBeDefined();
    expect(createMockRedis).toBeDefined();
    expect(createMockShopifyGraphQLClient).toBeDefined();
    expect(generateTestId).toBeDefined();
  });

  it('should create mock job', () => {
    const job = createMockJob({ test: 'data' });
    expect(job).toBeDefined();
    expect(job.data).toEqual({ test: 'data' });
    expect(job.id).toBe('test-job-id');
  });

  it('should generate test IDs', () => {
    const id1 = generateTestId('prefix');
    const id2 = generateTestId('prefix');
    expect(id1).toMatch(/^prefix_/);
    expect(id2).toMatch(/^prefix_/);
    expect(id1).not.toBe(id2); // Should be unique
  });

  it('should create mock Redis', () => {
    const redis = createMockRedis();
    expect(redis).toBeDefined();
    expect(redis.ping).toBeDefined();
    expect(redis.get).toBeDefined();
    expect(redis.set).toBeDefined();
  });
});

