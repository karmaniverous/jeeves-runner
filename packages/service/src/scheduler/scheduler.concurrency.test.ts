/**
 * Tests for scheduled runs dropped at maxConcurrency (#113, DD#73) and for
 * notification channel fallback (DD#77).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTestDb, type TestDb } from '../test-utils/db.js';
import {
  createSchedulerMocks,
  createTestScheduler,
  DEFAULT_EXECUTION_RESULT,
} from '../test-utils/scheduler.js';
import type { ExecutionResult } from './executor.js';

/** Insert a job; `busy` is disabled so only a manual trigger runs it. */
function insertJob(
  testDb: TestDb,
  id: string,
  enabled: boolean,
  onFailure: string | null = null,
): void {
  testDb.db
    .prepare(
      `INSERT INTO jobs (id, name, schedule, script, enabled, on_failure)
       VALUES (?, ?, '* * * * *', '/s.js', ?, ?)`,
    )
    .run(id, `Job ${id}`, enabled ? 1 : 0, onFailure);
}

describe('scheduler maxConcurrency (#113)', () => {
  let testDb: TestDb;
  let mocks: ReturnType<typeof createSchedulerMocks>;
  let release: (r: ExecutionResult) => void;
  let busyRun: Promise<unknown> = Promise.resolve();

  beforeEach(() => {
    vi.useFakeTimers();
    testDb = createTestDb();
    mocks = createSchedulerMocks();
    release = () => undefined;
    // The first execution (the manual 'busy' run) holds the only slot.
    mocks.executorMock.mockImplementation(
      () =>
        new Promise<ExecutionResult>((resolve) => {
          release = resolve;
        }),
    );
  });

  afterEach(async () => {
    // Let the manual run finish writing before the DB closes.
    release({ ...DEFAULT_EXECUTION_RESULT });
    await busyRun;
    vi.useRealTimers();
    testDb.cleanup();
  });

  /** Occupy the single slot, then let the 'late' schedule fire. */
  async function fireLateWhileBusy(
    defaultOnFailure: string | null,
  ): Promise<ReturnType<typeof createTestScheduler>> {
    const scheduler = createTestScheduler(testDb.db, mocks, {
      maxConcurrency: 1,
      notifications: { defaultOnFailure, defaultOnSuccess: null },
    });
    scheduler.start();
    busyRun = scheduler.triggerJob('busy');
    await vi.advanceTimersByTimeAsync(60_000);
    return scheduler;
  }

  /** Skipped run rows. */
  function skippedRuns() {
    return testDb.db
      .prepare(
        "SELECT job_id, trigger, error FROM runs WHERE status = 'skipped'",
      )
      .all() as { job_id: string; trigger: string; error: string }[];
  }

  it(
    'records the skipped scheduled run and alerts the job channel',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A scheduled run dropped because the runner is full leaves no record and no alert.',
      },
    },
    async () => {
      insertJob(testDb, 'busy', false);
      insertJob(testDb, 'late', true, 'C-LATE');

      const scheduler = await fireLateWhileBusy('C-DEFAULT');

      expect(mocks.executorMock).toHaveBeenCalledTimes(1);
      expect(skippedRuns()).toEqual([
        {
          job_id: 'late',
          trigger: 'schedule',
          error: 'max_concurrency: 1/1 running (busy)',
        },
      ]);
      expect(mocks.notifyFailureMock).toHaveBeenCalledExactlyOnceWith(
        'Job late',
        0,
        'Scheduled run skipped: max_concurrency: 1/1 running (busy)',
        'C-LATE',
      );
      expect(scheduler.getRunningJobs()).toEqual(['busy']);
    },
  );
});
