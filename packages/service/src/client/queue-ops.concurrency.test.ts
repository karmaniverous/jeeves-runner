/**
 * Concurrency tests for `dequeue` against a real second writer (#126).
 * The competing connections live in worker threads: `node:sqlite` is
 * synchronous, so only another thread can release a lock while the test
 * connection waits on it.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createTestDb } from '../test-utils/db.js';
import { startConsumer } from '../test-utils/sqlite-workers.js';
import { createQueueOps } from './queue-ops.js';

const QUEUE = 'concurrency';

function seed(testDb: TestDb, count: number): void {
  const ops = createQueueOps(testDb.db);
  for (let i = 0; i < count; i++) ops.enqueue(QUEUE, { i });
}

function attemptsById(testDb: TestDb): Map<number, number> {
  const rows = testDb.db
    .prepare('SELECT id, attempts FROM queue_items WHERE queue_id = ?')
    .all(QUEUE) as { id: number; attempts: number }[];
  return new Map(rows.map((r) => [r.id, r.attempts]));
}

describe('dequeue with a competing writer', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it(
    'gives two consumers in separate threads disjoint claims covering every item',
    {
      meta: {
        harm: 'unwanted-run',
        catches: 'Two consumers claim the same item, so it is handled twice.',
      },
    },
    async () => {
      seed(testDb, 40);
      const a = startConsumer(testDb.dbPath, QUEUE);
      const b = startConsumer(testDb.dbPath, QUEUE);
      await Promise.all([a.ready, b.ready]);
      a.go();
      b.go();
      const [idsA, idsB] = await Promise.all([a.claimed, b.claimed]);

      const all = [...idsA, ...idsB];
      expect(new Set(all).size).toBe(all.length);
      const attempts = attemptsById(testDb);
      expect(all.sort((x, y) => x - y)).toEqual(
        [...attempts.keys()].sort((x, y) => x - y),
      );
      for (const id of all) expect(attempts.get(id)).toBe(1);
    },
  );
});
