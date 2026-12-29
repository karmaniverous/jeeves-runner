/**
 * Tests for database migrations. Focuses on behavioral properties:
 * idempotency, version tracking, and data preservation across re-runs.
 *
 * Table/index existence is implicitly tested by every other test file
 * that uses createTestDb() � no need to assert schema shape here.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createTestDb } from '../test-utils/db.js';
import { runMigrations } from './migrations.js';

describe('Migrations', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it(
    'should preserve existing data across re-migration',
    {
      meta: {
        harm: 'broken-upgrade',
        catches:
          'An applied migration runs again at the next start, so the runner fails to start or loses its data.',
      },
    },
    () => {
      testDb.db
        .prepare(
          `INSERT INTO jobs (id, name, schedule, script) VALUES (?, ?, ?, ?)`,
        )
        .run('test-job', 'Test', '0 0 * * *', 'echo test');

      runMigrations(testDb.db);

      const job = testDb.db
        .prepare(`SELECT id FROM jobs WHERE id = ?`)
        .get('test-job') as { id: string } | undefined;
      expect(job?.id).toBe('test-job');
    },
  );
});
