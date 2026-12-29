/** The numbers in a queue's status. */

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
      const insert = testDb.db.prepare(
        "INSERT INTO queue_items (queue_id, payload, status) VALUES ('q1', '{}', ?)",
      );
      // A different number for each state, so that mixing two up shows.
      for (const status of [
        'pending',
        ...['processing', 'processing'],
        ...['failed', 'failed', 'failed'],
      ])
        insert.run(status);

      const response = await app.inject({
        method: 'GET',
        url: '/queues/q1/status',
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        depth: 1,
        claimedCount: 2,
        failedCount: 3,
      });
    },
  );
});
