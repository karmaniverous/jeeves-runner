/** The latest run in the job list and in a job's history. */

import { expect, it } from 'vitest';

import { createRouteTestHarness } from '../test-utils/routes.js';

it(
  'shows the newest run of each job',
  {
    meta: {
      harm: 'silent-failure',
      catches:
        "The job list or a job's history shows an old run, or another job's, so a job that now fails still looks fine.",
    },
  },
  async () => {
    const { app, testDb } = await createRouteTestHarness();
    try {
      testDb.db.exec(`
        INSERT INTO jobs (id, name, schedule, script) VALUES
          ('a', 'A', '0 0 * * *', '/a.js'), ('b', 'B', '0 0 * * *', '/b.js');
        INSERT INTO runs (job_id, status, started_at) VALUES
          ('a', 'ok', '2026-01-01 00:00:00'),
          ('a', 'error', '2026-01-02 00:00:00'),
          ('b', 'timeout', '2026-01-03 00:00:00');
      `);

      const jobs = await app.inject({ method: 'GET', url: '/jobs' });
      expect(jobs.json()).toMatchObject({
        jobs: [
          { id: 'a', last_status: 'error', last_run: '2026-01-02 00:00:00' },
          { id: 'b', last_status: 'timeout', last_run: '2026-01-03 00:00:00' },
        ],
      });

      const runs = await app.inject({
        method: 'GET',
        url: '/jobs/a/runs?limit=1',
      });
      expect(runs.json()).toMatchObject({ runs: [{ status: 'error' }] });
    } finally {
      await app.close();
      testDb.cleanup();
    }
  },
);
