/**
 * Tests for cron-registry reconciliation behavior.
 * Validates that rrstack jobs are correctly re-armed after reconciliation.
 */

import type { Logger } from 'pino';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTestDb } from '../test-utils/db.js';
import {
  createSchedulerMocks,
  createTestConfig,
} from '../test-utils/scheduler.js';
import { createScheduler } from './scheduler.js';

describe('cron-registry reconciliation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it(
    'recovers after multiple reconciliations',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A job fires once and is not scheduled again, so it stops without a trace.',
      },
    },
    async () => {
      const testDb = createTestDb();
      const { db } = testDb;

      db.prepare(
        `INSERT INTO jobs (id, name, schedule, script, enabled)
       VALUES (?, ?, ?, ?, ?)`,
      ).run('rr-stale', 'Periodic Job', '*/5 * * * *', '/path/to/script.js', 1);

      const mocks = createSchedulerMocks();
      const scheduler = createScheduler({
        db,
        executor: mocks.executorMock,
        notifier: mocks.notifier,
        config: createTestConfig(),
        logger: mocks.logger as unknown as Logger,
      });

      scheduler.start();
      const callsBefore = mocks.executorMock.mock.calls.length;

      // First fire
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(mocks.executorMock).toHaveBeenCalledTimes(callsBefore + 1);

      // Second fire
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(mocks.executorMock).toHaveBeenCalledTimes(callsBefore + 2);

      // Multiple reconciliations shouldn't break the schedule
      scheduler.reconcileNow();
      scheduler.reconcileNow();
      scheduler.reconcileNow();

      // Should still fire after reconciliations
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(mocks.executorMock).toHaveBeenCalledTimes(callsBefore + 3);

      void scheduler.stop();
      testDb.cleanup();
    },
  );
});
