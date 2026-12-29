/**
 * Failed runs: one that finishes with an error, one whose execution throws (#137), and runs that can't be recorded.
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import type { RunnerConfig } from '../schemas/config.js';
import { createTestDb, type TestDb } from '../test-utils/db.js';
import {
  createSchedulerMocks,
  createTestScheduler,
  DEFAULT_EXECUTION_RESULT,
} from '../test-utils/scheduler.js';
import type { ExecutionResult } from './executor.js';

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

describe('a run that finishes with an error', () => {
  it(
    "runs with the job's args and env, is recorded and is alerted",
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A job runs without its arguments or env settings, or fails without a record or an alert.',
      },
    },
    async () => {
      addJob('j', 'script', 'C-JOB');
      testDb.db
        .prepare('UPDATE jobs SET args = ?, env = ? WHERE id = ?')
        .run('["--live"]', '{"CUSTOMER":"vc"}', 'j');
      const mocks = createSchedulerMocks();
      const failed: ExecutionResult = {
        ...DEFAULT_EXECUTION_RESULT,
        status: 'error',
        exitCode: 1,
        error: 'Exit code 1',
      };
      mocks.executorMock.mockResolvedValueOnce(failed);

      await createTestScheduler(testDb.db, mocks).triggerJob('j');

      expect(mocks.executorMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          jobArgs: ['--live'],
          jobEnv: { CUSTOMER: 'vc' },
        }),
      );
      expect(runsOf('j')).toEqual([
        { status: 'error', error: 'Exit code 1', exit_code: 1, finished: 1 },
      ]);
      expect(mocks.dispatchResultMock).toHaveBeenCalledExactlyOnceWith(
        failed,
        'Job j',
        null,
        'C-JOB',
        mocks.logger,
      );
    },
  );
});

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

describe('a run that cannot be recorded', () => {
  beforeEach(() => {
    testDb.db.exec(
      "CREATE TRIGGER no_finish BEFORE UPDATE ON runs BEGIN SELECT RAISE(ABORT, 'database is locked'); END;",
    );
  });

  it(
    'is still alerted when its execution throws',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A run that could not start sends no alert when the database is locked as well.',
      },
    },
    async () => {
      addJob('j', 'script');
      const mocks = createSchedulerMocks();
      mocks.executorMock.mockRejectedValueOnce(new Error('spawn EACCES'));
      const scheduler = createTestScheduler(testDb.db, mocks);

      await expect(scheduler.triggerJob('j')).rejects.toThrow('spawn EACCES');
      expect(mocks.dispatchResultMock).toHaveBeenCalledOnce();
    },
  );

  it(
    'is still alerted when it finishes',
    {
      meta: {
        harm: 'silent-failure',
        catches: 'A failed run sends no alert when its end cannot be recorded.',
      },
    },
    async () => {
      addJob('j', 'script');
      const mocks = createSchedulerMocks();

      await createTestScheduler(testDb.db, mocks).triggerJob('j');

      expect(mocks.dispatchResultMock).toHaveBeenCalledOnce();
    },
  );

  it.each([
    {
      end: 'throws',
      run: () => Promise.reject(new Error('spawn EACCES')),
    },
    {
      end: 'finishes',
      run: () => Promise.resolve(DEFAULT_EXECUTION_RESULT),
    },
  ])(
    'frees its slot when it $end',
    {
      meta: {
        harm: 'outage',
        catches:
          'A run whose end cannot be recorded keeps its slot, so after a few of them no job runs.',
      },
    },
    async ({ run }) => {
      addJob('j', 'script');
      const mocks = createSchedulerMocks();
      mocks.executorMock.mockImplementationOnce(run);
      const scheduler = createTestScheduler(testDb.db, mocks);

      await Promise.allSettled([scheduler.triggerJob('j')]);
      expect(scheduler.getRunningJobs()).toEqual([]);
    },
  );
});

describe('a run whose record cannot be created', () => {
  beforeEach(() => {
    testDb.db.exec(
      "CREATE TRIGGER no_start BEFORE INSERT ON runs BEGIN SELECT RAISE(ABORT, 'database is locked'); END;",
    );
  });

  it(
    'is alerted, since it does not start',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A scheduled run that cannot start because the database is locked sends no alert.',
      },
    },
    async () => {
      addJob('j', 'script');
      const mocks = createSchedulerMocks();
      const scheduler = createTestScheduler(testDb.db, mocks);

      await expect(scheduler.triggerJob('j')).rejects.toThrow(
        'database is locked',
      );

      expect(mocks.dispatchResultMock).toHaveBeenCalledOnce();
    },
  );

  it(
    'is alerted when it was dropped at maxConcurrency',
    {
      meta: {
        harm: 'outage',
        catches:
          'A run dropped while the database is locked ends the whole runner, and its alert is lost.',
      },
    },
    async () => {
      vi.useFakeTimers();
      onTestFinished(() => {
        vi.useRealTimers();
      });
      addJob('j', 'script', 'C-JOB');
      testDb.db.exec("UPDATE jobs SET schedule = '* * * * *'");
      const mocks = createSchedulerMocks();
      createTestScheduler(testDb.db, mocks, { maxConcurrency: 0 }).start();

      await vi.advanceTimersByTimeAsync(60_000);

      expect(mocks.notifyFailureMock).toHaveBeenCalledOnce();
    },
  );
});
