/** `PATCH /jobs/:id` leaves omitted fields as they were (#114). */

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createRouteTestHarness } from '../test-utils/routes.js';

describe('Job CRUD routes', () => {
  let testDb: TestDb;
  let app: FastifyInstance;

  beforeEach(async () => {
    const harness = await createRouteTestHarness();
    testDb = harness.testDb;
    app = harness.app;
  });

  afterEach(async () => {
    await app.close();
    testDb.cleanup();
  });

  it(
    'PATCH /jobs/:id should leave omitted fields unchanged (#114)',
    {
      meta: {
        harm: 'data-loss',
        catches:
          'Renaming a job resets its other settings to the defaults and switches it back on.',
      },
    },
    async () => {
      testDb.db
        .prepare(
          `INSERT INTO jobs (id, name, schedule, script, enabled, overlap_policy, type, source_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          'keep-disabled',
          'Original',
          '0 0 * * *',
          'echo test',
          0,
          'allow',
          'session',
          'inline',
        );

      const response = await app.inject({
        method: 'PATCH',
        url: '/jobs/keep-disabled',
        payload: { name: 'Renamed' },
      });

      expect(response.statusCode).toBe(200);

      const job = testDb.db
        .prepare(
          'SELECT name, enabled, overlap_policy, type, source_type FROM jobs WHERE id = ?',
        )
        .get('keep-disabled') as {
        name: string;
        enabled: number;
        overlap_policy: string;
        type: string;
        source_type: string;
      };
      expect(job).toEqual({
        name: 'Renamed',
        enabled: 0,
        overlap_policy: 'allow',
        type: 'session',
        source_type: 'inline',
      });
    },
  );
});
