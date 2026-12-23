/**
 * Tests for state operations module.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createTestDb } from '../test-utils/db.js';
import { createCollectionOps, createStateOps, parseTtl } from './state-ops.js';

describe('parseTtl', () => {
  it('should parse days and return ISO datetime', () => {
    const before = Date.now();
    const result = parseTtl('30d');
    const after = Date.now();
    const parsed = new Date(result).getTime();
    const expectedMin = before + 30 * 24 * 60 * 60 * 1000;
    const expectedMax = after + 30 * 24 * 60 * 60 * 1000;
    expect(parsed).toBeGreaterThanOrEqual(expectedMin - 1000);
    expect(parsed).toBeLessThanOrEqual(expectedMax + 1000);
  });

  it('should parse hours and return ISO datetime', () => {
    const before = Date.now();
    const result = parseTtl('24h');
    const after = Date.now();
    const parsed = new Date(result).getTime();
    const expectedMin = before + 24 * 60 * 60 * 1000;
    const expectedMax = after + 24 * 60 * 60 * 1000;
    expect(parsed).toBeGreaterThanOrEqual(expectedMin - 1000);
    expect(parsed).toBeLessThanOrEqual(expectedMax + 1000);
  });

  it('should parse minutes and return ISO datetime', () => {
    const before = Date.now();
    const result = parseTtl('60m');
    const after = Date.now();
    const parsed = new Date(result).getTime();
    const expectedMin = before + 60 * 60 * 1000;
    const expectedMax = after + 60 * 60 * 1000;
    expect(parsed).toBeGreaterThanOrEqual(expectedMin - 1000);
    expect(parsed).toBeLessThanOrEqual(expectedMax + 1000);
  });

  it('should throw on invalid format', () => {
    expect(() => parseTtl('invalid')).toThrow('Invalid TTL format');
  });

  it('should throw on unknown unit', () => {
    expect(() => parseTtl('30x')).toThrow('Invalid TTL format');
  });
});

describe('StateOps', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('should get and set state', () => {
    const ops = createStateOps(testDb.db);
    ops.setState('test', 'key1', 'value1');
    expect(ops.getState('test', 'key1')).toBe('value1');
  });

  it('should delete state', () => {
    const ops = createStateOps(testDb.db);
    ops.setState('test', 'key1', 'value1');
    ops.deleteState('test', 'key1');
    expect(ops.getState('test', 'key1')).toBeNull();
  });

  it('should get and set state (aliases)', () => {
    const ops = createStateOps(testDb.db);
    ops.setState('test', 'key1', 'value1');
    expect(ops.getState('test', 'key1')).toBe('value1');
  });

  it('should return null for expired state', () => {
    const ops = createStateOps(testDb.db);
    // Set a state with TTL in the past (simulate expiry by direct SQL)
    testDb.db
      .prepare(
        `INSERT INTO state (namespace, key, value, expires_at) VALUES (?, ?, ?, datetime('now', '-1 minute'))`,
      )
      .run('test', 'expired-key', 'value');
    expect(ops.getState('test', 'expired-key')).toBeNull();
  });

  describe('ttl', () => {
    /** Set `key` with a one-minute ttl, `minutesAgo` minutes ago. */
    const setAgo = (key: string, minutesAgo: number) => {
      vi.useFakeTimers({ now: Date.now() - minutesAgo * 60_000 });
      createStateOps(testDb.db).setState('test', key, 'old', { ttl: '1m' });
      vi.useRealTimers();
    };

    it('should hide a value as soon as its ttl has passed', () => {
      setAgo('past', 2);
      setAgo('live', 0);
      const ops = createStateOps(testDb.db);
      expect(ops.getState('test', 'past')).toBeNull();
      expect(ops.getState('test', 'live')).toBe('old');
    });

    it('should keep a value whose expiry is past the year 9999', () => {
      const ops = createStateOps(testDb.db);
      ops.setState('test', 'far', 'v', { ttl: '9999999d' });
      expect(ops.getState('test', 'far')).toBe('v');
    });

    it('should drop a past expiry when set again without a ttl', () => {
      setAgo('past', 2);
      const ops = createStateOps(testDb.db);
      ops.setState('test', 'past', 'new');
      expect(ops.getState('test', 'past')).toBe('new');
    });

    it('should keep an expiry still ahead when set again without a ttl', () => {
      setAgo('live', 0);
      const expiry = () =>
        testDb.db.prepare(`SELECT expires_at FROM state`).get();
      const before = expiry();
      createStateOps(testDb.db).setState('test', 'live', 'new');
      expect(before).toEqual({ expires_at: expect.any(String) as string });
      expect(expiry()).toEqual(before);
    });
  });
});

describe('CollectionOps', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('should set and check item existence', () => {
    const ops = createCollectionOps(testDb.db);
    ops.setItem('test', 'key1', 'item1', 'value1');
    expect(ops.hasItem('test', 'key1', 'item1')).toBe(true);
  });

  it('should get item value', () => {
    const ops = createCollectionOps(testDb.db);
    ops.setItem('test', 'key1', 'item1', 'value1');
    expect(ops.getItem('test', 'key1', 'item1')).toBe('value1');
  });

  it('should delete item', () => {
    const ops = createCollectionOps(testDb.db);
    ops.setItem('test', 'key1', 'item1', 'value1');
    ops.deleteItem('test', 'key1', 'item1');
    expect(ops.hasItem('test', 'key1', 'item1')).toBe(false);
  });

  it('should count items', () => {
    const ops = createCollectionOps(testDb.db);
    ops.setItem('test', 'key1', 'item1', 'value1');
    ops.setItem('test', 'key1', 'item2', 'value2');
    expect(ops.countItems('test', 'key1')).toBe(2);
  });
});
