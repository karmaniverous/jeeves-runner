/**
 * A run whose execution throws (instead of returning a result) is finished as an `error` run with the thrown message, so a manual trigger answered `RUNNER_TRIGGER_FAILED` (DD#96) leaves its cause on the run; the throw still reaches the caller, the slot is freed, and the run is alerted like any other error run to the job's `on_failure`, else `notifications.defaultOnFailure` (#137). Neither a failure to record the run nor a failed alert hides the original error.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { RunnerConfig } from '../schemas/config.js';
import { createTestDb, type TestDb } from '../test-utils/db.js';
import {
  createSchedulerMocks,
  createTestScheduler,
} from '../test-utils/scheduler.js';

let testDb: TestDb;

beforeEach(() => {
  testDb = createTestDb();
});

afterEach(() => {
  testDb.cleanup();
});

/** Insert one enabled job, optionally with its own failure channel. */
const addJob = (
  id: string,
  type: 'script' | 'session',
  onFailure: string | null = null,
) =>
  testDb.db
    .prepare(
      'INSERT INTO jobs (id, name, schedule, script, type, on_failure) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(id, `Job ${id}`, '0 0 * * *', 'x', type, onFailure);

/** Notification defaults for the scheduler config. */
const notifications = (
  defaultOnFailure: string | null,
): Partial<RunnerConfig> => ({
  notifications: { defaultOnFailure, defaultOnSuccess: 'C-SUCCESS' },
});

/** Every run of a job, oldest first. */
const runsOf = (id: string) =>
  testDb.db
    .prepare(
      'SELECT status, error, exit_code, finished_at IS NOT NULL AS finished FROM runs WHERE job_id = ? ORDER BY id',
    )
    .all(id);

describe('a run whose execution throws', () => {
  it(
    'is recorded as an error run with the message: an executor that rejects',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A run that could not start stays "running" in the history, so it never counts as an error.',
      },
    },
    async () => {
      addJob('j', 'script');
      const mocks = createSchedulerMocks();
      mocks.executorMock.mockRejectedValueOnce(new Error('spawn EACCES'));
      const scheduler = createTestScheduler(testDb.db, mocks);

      await expect(scheduler.triggerJob('j')).rejects.toThrow('spawn EACCES');
      expect(runsOf('j')).toEqual([
        {
          status: 'error',
          error: 'spawn EACCES',
          exit_code: null,
          finished: 1,
        },
      ]);
    },
  );
});

describe('the alert for a run whose execution throws (#137)', () => {
  it(
    'falls back to notifications.defaultOnFailure when the job has none',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A run that could not start sends no alert to the default failure channel.',
      },
    },
    async () => {
      addJob('j', 'script');
      const mocks = createSchedulerMocks();
      mocks.executorMock.mockRejectedValueOnce(new Error('spawn EACCES'));
      const scheduler = createTestScheduler(
        testDb.db,
        mocks,
        notifications('C-DEFAULT'),
      );

      await expect(scheduler.triggerJob('j')).rejects.toThrow('spawn EACCES');
      expect(mocks.dispatchResultMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ status: 'error', error: 'spawn EACCES' }),
        'Job j',
        'C-SUCCESS',
        'C-DEFAULT',
        mocks.logger,
      );
    },
  );
});

describe('a run whose error cannot be recorded', () => {
  it('still rejects with the original error, logs the failure and frees the slot', async () => {
    addJob('j', 'script');
    testDb.db.exec(
      "CREATE TRIGGER no_finish BEFORE UPDATE ON runs BEGIN SELECT RAISE(ABORT, 'database is locked'); END;",
    );
    const mocks = createSchedulerMocks();
    mocks.executorMock.mockRejectedValueOnce(new Error('spawn EACCES'));
    const scheduler = createTestScheduler(testDb.db, mocks);

    await expect(scheduler.triggerJob('j')).rejects.toThrow('spawn EACCES');
    expect(mocks.logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ jobId: 'j' }),
      'Failed to record the error run',
    );
    expect(mocks.dispatchResultMock).toHaveBeenCalledOnce();
    expect(scheduler.getRunningJobs()).toEqual([]);
  });
});
