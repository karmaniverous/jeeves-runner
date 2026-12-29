/**
 * Tests for state operations module.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createTestDb } from '../test-utils/db.js';
import { createStateOps } from './state-ops.js';

describe('StateOps', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
  });

  afterEach(() => {
    testDb.cleanup();
  });

  describe('ttl', () => {
    /** Set `key` with a one-minute ttl, `minutesAgo` minutes ago. */
    const setAgo = (key: string, minutesAgo: number) => {
      vi.useFakeTimers({ now: Date.now() - minutesAgo * 60_000 });
      createStateOps(testDb.db).setState('test', key, 'old', { ttl: '1m' });
      vi.useRealTimers();
    };

    it(
      'should drop a past expiry when set again without a ttl',
      {
        meta: {
          harm: 'data-loss',
          catches:
            'A value saved over an expired one stays hidden and the next clean-up deletes it.',
        },
      },
      () => {
        setAgo('past', 2);
        const ops = createStateOps(testDb.db);
        ops.setState('test', 'past', 'new');
        expect(ops.getState('test', 'past')).toBe('new');
      },
    );
  });
});
