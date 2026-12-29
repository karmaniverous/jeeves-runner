/** What the job routes save. */

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createRouteTestHarness } from '../test-utils/routes.js';

describe('Job state, script and field routes', () => {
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
    'POST /jobs should save what it is given',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A new job is saved without its arguments or env settings, or switched on although it was created off, with a reply that says it worked.',
      },
    },
    async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/jobs',
        payload: {
          id: 'full-job',
          name: 'Full Job',
          schedule: '0 * * * *',
          script: '/path/to/script.ts',
          output_channel: 'C123CHAN',
          env: { CUSTOMER: 'vc', MODE: 'live' },
          args: ['--verbose', '--dry-run'],
          enabled: false,
        },
      });

      expect(response.statusCode).toBe(201);

      const job = testDb.db
        .prepare(
          'SELECT enabled, output_channel, env, args FROM jobs WHERE id = ?',
        )
        .get('full-job') as {
        enabled: number;
        output_channel: string | null;
        env: string | null;
        args: string | null;
      };
      expect(job.enabled).toBe(0);
      expect(job.output_channel).toBe('C123CHAN');
      expect(JSON.parse(job.env!)).toEqual({ CUSTOMER: 'vc', MODE: 'live' });
      expect(JSON.parse(job.args!)).toEqual(['--verbose', '--dry-run']);
    },
  );

  it(
    'PATCH /jobs/:id should save what it is given',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A change to a job, such as its schedule or switching it off, is dropped, with a reply that says it worked.',
      },
    },
    async () => {
      testDb.db
        .prepare(
          `INSERT INTO jobs (id, name, schedule, script, enabled)
         VALUES (?, ?, ?, ?, ?)`,
        )
        .run('patch-fields', 'Patch', '0 0 * * *', '/script.js', 1);

      const response = await app.inject({
        method: 'PATCH',
        url: '/jobs/patch-fields',
        payload: {
          output_channel: 'C456CHAN',
          env: { KEY: 'value' },
          args: ['--flag'],
          schedule: '0 5 * * *',
          enabled: false,
        },
      });

      expect(response.statusCode).toBe(200);

      const job = testDb.db
        .prepare(
          'SELECT output_channel, env, args, schedule, enabled FROM jobs WHERE id = ?',
        )
        .get('patch-fields') as {
        output_channel: string | null;
        env: string | null;
        args: string | null;
        schedule: string;
        enabled: number;
      };
      expect(job).toMatchObject({ schedule: '0 5 * * *', enabled: 0 });
      expect(job.output_channel).toBe('C456CHAN');
      expect(JSON.parse(job.env!)).toEqual({ KEY: 'value' });
      expect(JSON.parse(job.args!)).toEqual(['--flag']);
    },
  );

  it(
    'saves a disable, a new script path and an enable',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'Switching a job off or on, or giving it another script, changes nothing, with a reply that says it worked.',
      },
    },
    async () => {
      testDb.db
        .prepare(
          "INSERT INTO jobs (id, name, schedule, script) VALUES ('j', 'J', '0 0 * * *', '/old.js')",
        )
        .run();

      await app.inject({ method: 'PATCH', url: '/jobs/j/disable' });
      await app.inject({
        method: 'PUT',
        url: '/jobs/j/script',
        payload: { script: '/new.js' },
      });

      expect(
        testDb.db.prepare('SELECT enabled, script FROM jobs').get(),
      ).toEqual({ enabled: 0, script: '/new.js' });

      await app.inject({ method: 'PATCH', url: '/jobs/j/enable' });
      expect(testDb.db.prepare('SELECT enabled FROM jobs').get()).toEqual({
        enabled: 1,
      });
    },
  );

  it(
    'DELETE /jobs/:id deletes that job and its runs only',
    {
      meta: {
        harm: 'data-loss',
        catches: 'Deleting a job deletes other jobs or their run history.',
      },
    },
    async () => {
      testDb.db.exec(`
        INSERT INTO jobs (id, name, schedule, script) VALUES
          ('a', 'A', '0 0 * * *', '/a.js'), ('b', 'B', '0 0 * * *', '/b.js'),
          ('c', 'C', '0 0 * * *', '/c.js');
        INSERT INTO runs (job_id, status) VALUES ('a', 'ok'), ('b', 'ok'), ('c', 'ok');
      `);

      await app.inject({ method: 'DELETE', url: '/jobs/b' });

      expect(testDb.db.prepare('SELECT id FROM jobs').all()).toEqual([
        { id: 'a' },
        { id: 'c' },
      ]);
      expect(testDb.db.prepare('SELECT job_id FROM runs').all()).toEqual([
        { job_id: 'a' },
        { job_id: 'c' },
      ]);
    },
  );
});
