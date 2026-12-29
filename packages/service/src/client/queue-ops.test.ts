/**
 * Same-thread tests for queue operations: deduplication, attempt limits,
 * claim ordering, transaction rollback and retry/dead-letter handling.
 * Cross-connection locking (#126) is covered in
 * queue-ops.concurrency.test.ts, which runs writers in worker threads.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb, type TestDb } from '../test-utils/db.js';
import { createQueueOps, type QueueOps } from './queue-ops.js';

interface ItemRow {
  status: string;
  attempts: number;
  max_attempts: number;
  dedup_key: string | null;
  error: string | null;
  claimed_at: string | null;
  finished_at: string | null;
}

describe('createQueueOps', () => {
  let testDb: TestDb;
  let ops: QueueOps;

  /** Define a queue with the given dedup settings and attempt limit. */
  function defineQueue(
    id: string,
    dedupExpr: string | null,
    dedupScope: string | null,
    maxAttempts: number,
  ): void {
    testDb.db
      .prepare(
        'INSERT OR REPLACE INTO queues (id, name, dedup_expr, dedup_scope, max_attempts) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, id, dedupExpr, dedupScope, maxAttempts);
  }

  function item(id: number): ItemRow {
    return testDb.db
      .prepare(
        'SELECT status, attempts, max_attempts, dedup_key, error, claimed_at, finished_at FROM queue_items WHERE id = ?',
      )
      .get(id) as unknown as ItemRow;
  }

  beforeEach(() => {
    testDb = createTestDb();
    ops = createQueueOps(testDb.db);
  });

  afterEach(() => {
    testDb.cleanup();
  });

  describe('enqueue deduplication', () => {
    it('skips a duplicate while the first is pending or processing, then allows it once done (pending scope)', () => {
      defineQueue('q', '$.threadId', 'pending', 1);

      const first = ops.enqueue('q', { threadId: 't1' });
      expect(item(first).dedup_key).toBe('t1');
      expect(ops.enqueue('q', { threadId: 't1' })).toBe(-1);

      ops.dequeue('q');
      expect(item(first).status).toBe('processing');
      expect(ops.enqueue('q', { threadId: 't1' })).toBe(-1);

      ops.done(first);
      const again = ops.enqueue('q', { threadId: 't1' });
      expect(again).toBeGreaterThan(first);
    });

    it('keeps skipping after completion when the scope includes done', () => {
      defineQueue('q', '$.id', 'done', 1);

      const first = ops.enqueue('q', { id: 7 });
      ops.dequeue('q');
      ops.done(first);

      expect(ops.enqueue('q', { id: 7 })).toBe(-1);
      expect(ops.enqueue('q', { id: 8 })).toBeGreaterThan(first);
    });

    it(
      'does not deduplicate when the expression matches nothing',
      {
        meta: {
          harm: 'data-loss',
          catches:
            'Items without a duplicate key count as copies of each other, so all but the first are dropped.',
        },
      },
      () => {
        defineQueue('q', '$.missing', 'pending', 1);

        const a = ops.enqueue('q', { id: 1 });
        const b = ops.enqueue('q', { id: 1 });

        expect(b).toBeGreaterThan(a);
        expect(item(a).dedup_key).toBeNull();
      },
    );
  });

  describe('dequeue', () => {
    it('claims by priority, then age, up to the requested count', () => {
      const low = ops.enqueue('q', { n: 'low' });
      const high = ops.enqueue('q', { n: 'high' }, { priority: 5 });
      const low2 = ops.enqueue('q', { n: 'low2' });

      const claimed = ops.dequeue('q', 2);

      expect(claimed).toEqual([
        { id: high, payload: { n: 'high' } },
        { id: low, payload: { n: 'low' } },
      ]);
      expect(item(high)).toMatchObject({ status: 'processing', attempts: 1 });
      expect(item(high).claimed_at).not.toBeNull();
      expect(item(low2).status).toBe('pending');
      expect(ops.dequeue('q', 5).map((i) => i.id)).toEqual([low2]);
      expect(ops.dequeue('q')).toEqual([]);
    });

    it(
      'rolls back the claim when a payload is not valid JSON',
      {
        meta: {
          harm: 'data-loss',
          catches:
            'One unreadable item leaves the rest of its batch marked as being handled, so nobody ever handles them.',
        },
      },
      () => {
        const good = ops.enqueue('q', { n: 1 }, { priority: 1 });
        const bad = Number(
          testDb.db
            .prepare(
              "INSERT INTO queue_items (queue_id, payload, priority, max_attempts) VALUES ('q', '{not json', 0, 1)",
            )
            .run().lastInsertRowid,
        );

        expect(() => ops.dequeue('q', 2)).toThrow(SyntaxError);

        expect(item(good)).toMatchObject({ status: 'pending', attempts: 0 });
        expect(item(bad)).toMatchObject({ status: 'pending', attempts: 0 });
        expect(testDb.db.isTransaction).toBe(false);
      },
    );
  });

  describe('fail', () => {
    it(
      'returns an item to pending with the error while attempts remain',
      {
        meta: {
          harm: 'data-loss',
          catches:
            'An item whose handling failed is given up although it has attempts left.',
        },
      },
      () => {
        const id = ops.enqueue('q', { n: 1 }, { maxAttempts: 2 });
        ops.dequeue('q');

        ops.fail(id, 'transient');

        expect(item(id)).toMatchObject({
          status: 'pending',
          attempts: 1,
          error: 'transient',
          finished_at: null,
        });
        expect(ops.dequeue('q').map((i) => i.id)).toEqual([id]);
      },
    );

    it('dead-letters an item on its last attempt', () => {
      const id = ops.enqueue('q', { n: 1 }, { maxAttempts: 1 });
      ops.dequeue('q');

      ops.fail(id);

      expect(item(id)).toMatchObject({ status: 'failed', error: null });
      expect(item(id).finished_at).not.toBeNull();
      expect(ops.dequeue('q')).toEqual([]);
    });
  });
});
