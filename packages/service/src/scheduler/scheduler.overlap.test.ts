/** Scheduled runs of a job that is still running (DD#9), or whose schedule changes. */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createTestDb, type TestDb } from '../test-utils/db.js';
import {
  createSchedulerMocks,
  createTestScheduler,
  DEFAULT_EXECUTION_RESULT,
} from '../test-utils/scheduler.js';
import type { ExecutionResult } from './executor.js';

let testDb: TestDb;

beforeEach(() => {
  vi.useFakeTimers();
  testDb = createTestDb();
});

afterEach(() => {
  vi.useRealTimers();
  testDb.cleanup();
});

/** Add a job that runs every minute. */
function addJob(overlapPolicy: 'skip' | 'allow'): void {
  testDb.db
    .prepare(
      `INSERT INTO jobs (id, name, schedule, script, overlap_policy)
       VALUES ('job', 'Job', '* * * * *', '/s.js', ?)`,
    )
    .run(overlapPolicy);
}

/** Executions that go on until the test ends them, oldest first. */
function holdRuns(mocks: ReturnType<typeof createSchedulerMocks>) {
  const finish: (() => void)[] = [];
  mocks.executorMock.mockImplementation(
    () =>
      new Promise<ExecutionResult>((resolve) => {
        finish.push(() => {
          resolve({ ...DEFAULT_EXECUTION_RESULT });
        });
      }),
  );
  return finish;
}

it(
  'starts overlapping runs up to maxConcurrency (overlap_policy=allow)',
  {
    meta: {
      harm: 'silent-failure',
      catches:
        'A job that may overlap silently loses its runs, or gets past the limit on runs.',
    },
  },
  async () => {
    addJob('allow');
    const mocks = createSchedulerMocks();
    holdRuns(mocks);
    createTestScheduler(testDb.db, mocks, { maxConcurrency: 2 }).start();

    await vi.advanceTimersByTimeAsync(3 * 60_000);

    expect(mocks.executorMock).toHaveBeenCalledTimes(2);
  },
);

it(
  'still skips when another run of the job has ended',
  {
    meta: {
      harm: 'unwanted-run',
      catches:
        'A job set to skip overlapping runs runs twice at the same time.',
    },
  },
  async () => {
    addJob('skip');
    const mocks = createSchedulerMocks();
    const finish = holdRuns(mocks);
    // Room for more runs, so only the overlap policy can hold one back.
    const scheduler = createTestScheduler(testDb.db, mocks, {
      maxConcurrency: 9,
    });
    scheduler.start();
    await vi.advanceTimersByTimeAsync(60_000);
    const manual = scheduler.triggerJob('job');
    finish[1]();
    await manual;

    await vi.advanceTimersByTimeAsync(60_000);

    expect(mocks.executorMock).toHaveBeenCalledTimes(2);
  },
);

it(
  'runs a job on its new schedule after a change',
  {
    meta: {
      harm: 'silent-failure',
      catches:
        'A job keeps its old schedule after a change, and nothing says so.',
    },
  },
  async () => {
    addJob('skip');
    const mocks = createSchedulerMocks();
    const scheduler = createTestScheduler(testDb.db, mocks);
    scheduler.start();

    testDb.db.prepare("UPDATE jobs SET schedule = '*/10 * * * *'").run();
    scheduler.reconcileNow();
    await vi.advanceTimersByTimeAsync(10 * 60_000);

    expect(mocks.executorMock).toHaveBeenCalledTimes(1);
  },
);
