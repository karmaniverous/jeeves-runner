/**
 * Tests for database maintenance tasks: run pruning, state expiry, queue retention.
 */

import { pino } from 'pino';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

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

  it('should prune runs older than runRetentionDays', () => {
    const db = testDb.db;
    const logger = pino({ level: 'silent' });

    // Insert a job
    db.prepare(
      `INSERT INTO jobs (id, name, schedule, script) VALUES ('j1', 'J1', '0 * * * *', 'echo 1')`,
    ).run();

    // Insert an old run (40 days ago)
    db.prepare(
      `INSERT INTO runs (job_id, status, started_at) VALUES ('j1', 'ok', datetime('now', '-40 days'))`,
    ).run();

    // Insert a recent run (5 days ago)
    db.prepare(
      `INSERT INTO runs (job_id, status, started_at) VALUES ('j1', 'ok', datetime('now', '-5 days'))`,
    ).run();

    const maintenance = createMaintenance(
      db,
      { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
      logger,
    );
    maintenance.runNow();
    maintenance.stop();

    const runs = db.prepare('SELECT * FROM runs').all();
    expect(runs).toHaveLength(1);
  });

  it('should keep a run until the whole retention period has passed', () => {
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
  });

  it('should clean expired state entries', () => {
    const db = testDb.db;
    const logger = pino({ level: 'silent' });

    // Insert expired state
    db.prepare(
      `INSERT INTO state (namespace, key, value, expires_at) VALUES ('ns', 'expired', 'v', datetime('now', '-1 hour'))`,
    ).run();

    // Insert non-expired state
    db.prepare(
      `INSERT INTO state (namespace, key, value, expires_at) VALUES ('ns', 'valid', 'v', datetime('now', '+1 hour'))`,
    ).run();

    // Insert state without expiry
    db.prepare(
      `INSERT INTO state (namespace, key, value) VALUES ('ns', 'permanent', 'v')`,
    ).run();

    const maintenance = createMaintenance(
      db,
      { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
      logger,
    );
    maintenance.runNow();
    maintenance.stop();

    const states = db.prepare('SELECT key FROM state ORDER BY key').all() as {
      key: string;
    }[];
    expect(states.map((s) => s.key)).toEqual(['permanent', 'valid']);
  });

  it('should clean ISO expiries on the day they pass, but keep a key with items', () => {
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
      db.prepare(`SELECT expires_at FROM state WHERE key = 'with-items'`).get(),
    ).toEqual({ expires_at: null });
  });

  it('should leave a key that expires during the cleanup for the next one', () => {
    const db = testDb.db;
    db.exec(`
      INSERT INTO state (namespace, key, value, expires_at) VALUES
        ('ns', 'first', 'v', datetime('now', '-1 minute')),
        ('ns', 'second', 'v', datetime('now', '+1 minute'));
      -- Deleting 'first' stands in for the time that passes.
      CREATE TEMP TRIGGER time_passes AFTER DELETE ON state BEGIN
        UPDATE state SET expires_at = datetime('now', '-1 minute');
      END;`);
    const maintenance = createMaintenance(
      db,
      { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
      pino({ level: 'silent' }),
    );
    const keys = () => db.prepare('SELECT key, value FROM state').all();

    maintenance.runNow();
    expect(keys()).toEqual([{ key: 'second', value: 'v' }]);
    maintenance.runNow();
    expect(keys()).toEqual([]);
  });

  it('should prune old queue items based on retention_days', () => {
    const db = testDb.db;
    const logger = pino({ level: 'silent' });

    db.prepare(
      `INSERT INTO queues (id, name, max_attempts, retention_days) VALUES ('test-q', 'Test', 1, 7)`,
    ).run();

    // Old completed item (10 days ago)
    db.prepare(
      `INSERT INTO queue_items (queue_id, payload, status, finished_at) VALUES ('test-q', '"old"', 'done', datetime('now', '-10 days'))`,
    ).run();

    // Recent completed item (3 days ago)
    db.prepare(
      `INSERT INTO queue_items (queue_id, payload, status, finished_at) VALUES ('test-q', '"recent"', 'done', datetime('now', '-3 days'))`,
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
  });

  it('should use default 7-day retention for undefined queues', () => {
    const db = testDb.db;
    const logger = pino({ level: 'silent' });

    db.prepare(
      `INSERT INTO queue_items (queue_id, payload, status, finished_at) VALUES ('unknown', '"old"', 'done', datetime('now', '-10 days'))`,
    ).run();

    db.prepare(
      `INSERT INTO queue_items (queue_id, payload, status, finished_at) VALUES ('unknown', '"recent"', 'done', datetime('now', '-3 days'))`,
    ).run();

    const maintenance = createMaintenance(
      db,
      { runRetentionDays: 30, stateCleanupIntervalMs: 60000 },
      logger,
    );
    maintenance.runNow();
    maintenance.stop();

    const items = db
      .prepare("SELECT * FROM queue_items WHERE queue_id = 'unknown'")
      .all();
    expect(items).toHaveLength(1);
  });
});
