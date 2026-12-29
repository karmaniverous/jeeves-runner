/** The health numbers in `GET /status`. */

import { expect, it } from 'vitest';

import { createRouteTestHarness } from '../test-utils/routes.js';

it(
  'GET /status counts failed runs and jobs that could not be scheduled',
  {
    meta: {
      harm: 'silent-failure',
      catches:
        'Failed or timed-out runs, or jobs that will never run, are missing from the status, so a failing runner looks healthy.',
    },
  },
  async () => {
    const { app, testDb, scheduler } = await createRouteTestHarness();
    try {
      testDb.db.exec(
        "INSERT INTO jobs (id, name, schedule, script) VALUES ('j', 'J', '0 0 * * *', '/j.js')",
      );
      const insert = testDb.db.prepare(
        "INSERT INTO runs (job_id, status, started_at) VALUES ('j', ?, datetime('now', ?))",
      );
      insert.run('ok', '-1 minute');
      insert.run('error', '-1 minute');
      insert.run('timeout', '-1 minute');
      insert.run('error', '-2 hours');
      scheduler.getFailedRegistrations = () => ['a', 'b', 'c'];

      const response = await app.inject({ method: 'GET', url: '/status' });
      expect(response.json()).toMatchObject({
        health: { okLastHour: 1, errorsLastHour: 2, failedRegistrations: 3 },
      });
    } finally {
      await app.close();
      testDb.cleanup();
    }
  },
);
