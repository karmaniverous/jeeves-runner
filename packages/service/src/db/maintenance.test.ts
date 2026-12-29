/**
 * Tests for database maintenance tasks: run pruning, state expiry, queue retention.
 */

import { pino } from 'pino';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createTestDb } from '../test-utils/db.js';
import { createMaintenance } from './maintenance.js';

describe('Maintenance', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it(
    'should keep a run until the whole retention period has passed',
    {
      meta: {
        harm: 'data-loss',
        catches:
          'The clean-up deletes run history before its retention period is over.',
      },
    },
    () => {
      const db = testDb.db;
      db.prepare(
        `INSERT INTO jobs (id, name, schedule, script) VALUES ('j1', 'J1', '0 * * * *', 'echo 1')`,
      ).run();
      const insert = db.prepare(
        `INSERT INTO runs (job_id, status, started_at) VALUES ('j1', ?, datetime('now', '-30 days', ?))`,
      );
      insert.run('ok', '+1 minute');
      insert.run('error', '-1 minute');

      createMaintenance(
        db,
        { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
        pino({ level: 'silent' }),
      ).runNow();

      expect(db.prepare('SELECT status FROM runs').all()).toEqual([
        { status: 'ok' },
      ]);
    },
  );

  it(
    'should clean ISO expiries on the day they pass, but keep a key with items',
    {
      meta: {
        harm: 'data-loss',
        catches: 'The clean-up deletes saved state that has not expired yet.',
      },
    },
    () => {
      const db = testDb.db;
      const insert = db.prepare(
        `INSERT INTO state (namespace, key, value, expires_at) VALUES ('ns', ?, 'v', ?)`,
      );
      const inMinutes = (minutes: number) =>
        new Date(Date.now() + minutes * 60_000).toISOString();
      insert.run('expired', inMinutes(-1));
      insert.run('valid', inMinutes(1));
      insert.run('with-items', inMinutes(-1));
      db.prepare(
        `INSERT INTO state_items (namespace, key, item_key) VALUES ('ns', 'with-items', 'i')`,
      ).run();

      createMaintenance(
        db,
        { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
        pino({ level: 'silent' }),
      ).runNow();

      expect(
        db.prepare('SELECT key, value FROM state ORDER BY key').all(),
      ).toEqual([
        { key: 'valid', value: 'v' },
        { key: 'with-items', value: null },
      ]);
      // Cleared, so the key reads like one that never had a value of its own.
      expect(
        db
          .prepare(`SELECT expires_at FROM state WHERE key = 'with-items'`)
          .get(),
      ).toEqual({ expires_at: null });
    },
  );

  it(
    'should prune old queue items based on retention_days',
    {
      meta: {
        harm: 'data-loss',
        catches:
          "The clean-up deletes finished queue items before their queue's own retention is over.",
      },
    },
    () => {
      const db = testDb.db;
      const logger = pino({ level: 'silent' });

      db.prepare(
        `INSERT INTO queues (id, name, max_attempts, retention_days) VALUES ('test-q', 'Test', 1, 20)`,
      ).run();

      // Old completed item (past this queue's 20 days)
      db.prepare(
        `INSERT INTO queue_items (queue_id, payload, status, finished_at) VALUES ('test-q', '"old"', 'done', datetime('now', '-30 days'))`,
      ).run();

      // Newer completed item (past the default 7 days only)
      db.prepare(
        `INSERT INTO queue_items (queue_id, payload, status, finished_at) VALUES ('test-q', '"recent"', 'done', datetime('now', '-10 days'))`,
      ).run();

      // Pending item (never pruned)
      db.prepare(
        `INSERT INTO queue_items (queue_id, payload, status) VALUES ('test-q', '"pending"', 'pending')`,
      ).run();

      const maintenance = createMaintenance(
        db,
        { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
        logger,
      );
      maintenance.runNow();
      maintenance.stop();

      const items = db
        .prepare('SELECT payload FROM queue_items WHERE queue_id = ?')
        .all('test-q') as { payload: string }[];
      expect(items).toHaveLength(2);
      const payloads = items.map((i) => String(JSON.parse(i.payload)));
      expect(payloads).toEqual(expect.arrayContaining(['recent', 'pending']));
    },
  );

  it(
    'should carry on after a clean-up that fails',
    {
      meta: {
        harm: 'outage',
        catches:
          'A periodic clean-up that finds the database locked ends the whole runner.',
      },
    },
    () => {
      vi.useFakeTimers();
      onTestFinished(() => {
        vi.useRealTimers();
      });
      const maintenance = createMaintenance(
        testDb.db,
        { runRetentionDays: 30, stateCleanupIntervalMs: 60_000 },
        pino({ level: 'silent' }),
      );
      maintenance.start();
      testDb.db.exec('DROP TABLE runs');

      expect(() => vi.advanceTimersByTime(60_000)).not.toThrow();
      maintenance.stop();
    },
  );
});
