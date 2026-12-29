/**
 * Tests for queue and state inspection routes.
 */

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createRouteTestHarness } from '../test-utils/routes.js';

describe('Queue & State routes', () => {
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
    'GET /queues/:name/status should return correct counts',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'The queue status counts items in the wrong state, so a stuck queue looks empty.',
      },
    },
    async () => {
      testDb.db
        .prepare(
          `INSERT INTO queue_items (queue_id, payload, status) VALUES (?, ?, ?)`,
        )
        .run('q1', '{}', 'pending');
      testDb.db
        .prepare(
          `INSERT INTO queue_items (queue_id, payload, status, claimed_at) VALUES (?, ?, ?, datetime('now'))`,
        )
        .run('q1', '{}', 'processing');
      testDb.db
        .prepare(
          `INSERT INTO queue_items (queue_id, payload, status) VALUES (?, ?, ?)`,
        )
        .run('q1', '{}', 'failed');

      const response = await app.inject({
        method: 'GET',
        url: '/queues/q1/status',
      });
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body) as {
        depth: number;
        claimedCount: number;
        failedCount: number;
      };
      expect(body.depth).toBe(1);
      expect(body.claimedCount).toBe(1);
      expect(body.failedCount).toBe(1);
    },
  );
});
