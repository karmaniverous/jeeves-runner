/** A scheduled run while the job's previous run is still going (DD#9). */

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

it('skips a scheduled run while the job still runs (overlap_policy=skip)', async () => {
  testDb.db
    .prepare(
      `INSERT INTO jobs (id, name, schedule, script, overlap_policy)
       VALUES ('slow', 'Slow', '* * * * *', '/s.js', 'skip')`,
    )
    .run();
  const mocks = createSchedulerMocks();
  let finishFirst: (r: ExecutionResult) => void = () => undefined;
  mocks.executorMock.mockImplementationOnce(
    () =>
      new Promise<ExecutionResult>((resolve) => {
        finishFirst = resolve;
      }),
  );
  // Room for more runs, so only the overlap policy can hold one back.
  const scheduler = createTestScheduler(testDb.db, mocks, {
    maxConcurrency: 4,
  });
  scheduler.start();

  await vi.advanceTimersByTimeAsync(3 * 60_000);
  expect(mocks.executorMock).toHaveBeenCalledTimes(1);

  // The schedule was firing all along: the next run starts once the first ends.
  finishFirst({ ...DEFAULT_EXECUTION_RESULT });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(mocks.executorMock).toHaveBeenCalledTimes(2);

  await scheduler.stop();
});
