/** Error replies through the real routes: an id already in use or unknown, a schedule that can't be read, and a failed trigger whose cause is logged, never sent. */

import { STATUS_CODES } from 'node:http';
import { Writable } from 'node:stream';

import { RUNNER_ERROR_STATUS } from '@karmaniverous/jeeves-runner-core';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRunnerDescriptor } from '../descriptor.js';
import { runnerConfigSchema } from '../schemas/config.js';
import { createTestDb, type TestDb } from '../test-utils/db.js';
import {
  createMockScheduler,
  createRouteTestHarness,
} from '../test-utils/routes.js';
import { registerRoutes } from './routes.js';

let testDb: TestDb;
let app: FastifyInstance;
let scheduler: ReturnType<typeof createMockScheduler>;

beforeEach(async () => {
  ({ testDb, app, scheduler } = await createRouteTestHarness());
  testDb.db.exec(`
    INSERT INTO jobs (id, name, schedule, script) VALUES ('alpha', 'Alpha', '0 0 * * *', '/a.js');
  `);
});

afterEach(async () => {
  await app.close();
  testDb.cleanup();
});

/**
 * The exact body a runner error is sent with.
 *
 * @param code - A `RUNNER_*` code.
 * @param message - Its message.
 * @returns Fastify's standard body.
 */
const body = (code: keyof typeof RUNNER_ERROR_STATUS, message: string) => {
  const statusCode = RUNNER_ERROR_STATUS[code];
  return { statusCode, code, error: STATUS_CODES[statusCode], message };
};

/** Inject and return status and parsed body. */
async function send(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  payload?: object,
) {
  const res = await app.inject({
    method,
    url,
    ...(payload ? { payload } : {}),
  });
  return { status: res.statusCode, body: JSON.parse(res.body) as unknown };
}

describe('RUNNER_JOB_EXISTS (409)', () => {
  it(
    'createJob with an existing id keeps the existing job',
    {
      meta: {
        harm: 'data-loss',
        catches:
          'Creating a job under an id already in use replaces the existing job.',
      },
    },
    async () => {
      expect(
        await send('POST', '/jobs', {
          id: 'alpha',
          name: 'Other',
          schedule: '0 1 * * *',
          script: '/o.js',
        }),
      ).toEqual({
        status: 409,
        body: body('RUNNER_JOB_EXISTS', 'Job already exists: alpha'),
      });
      expect(
        testDb.db.prepare("SELECT name FROM jobs WHERE id = 'alpha'").get(),
      ).toEqual({ name: 'Alpha' });
      expect(scheduler.reconcileNowMock).not.toHaveBeenCalled();
    },
  );
});

describe('RUNNER_JOB_NOT_FOUND (404)', () => {
  it.each([
    ['PATCH', '/jobs/nope', { enabled: false }],
    ['DELETE', '/jobs/nope', undefined],
    ['PATCH', '/jobs/nope/disable', undefined],
    ['PUT', '/jobs/nope/script', { script: '/n.js' }],
  ] as const)(
    '%s %s refuses an unknown id',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'Switching off, deleting or changing a job under a mistyped id reports success, and the real job goes on as before.',
      },
    },
    async (method, url, payload) => {
      expect(await send(method, url, payload)).toMatchObject({
        status: 404,
        body: { code: 'RUNNER_JOB_NOT_FOUND' },
      });
    },
  );
});

describe('RUNNER_INVALID_SCHEDULE (400)', () => {
  it.each([
    ['POST', '/jobs', { id: 'new', name: 'New', script: '/n.js' }],
    ['PATCH', '/jobs/alpha', {}],
  ] as const)(
    "%s %s refuses a schedule that can't be read",
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A job is saved with a schedule that never fires, with a reply that says it worked.',
      },
    },
    async (method, url, payload) => {
      expect(
        await send(method, url, { ...payload, schedule: 'every so often' }),
      ).toMatchObject({
        status: 400,
        body: { code: 'RUNNER_INVALID_SCHEDULE' },
      });
    },
  );
});

describe('logs and non-catalog routes (registerErrorHandlers)', () => {
  /** A Fastify app on the runner routes with a captured error log. */
  async function loggedApp(extra?: (app: FastifyInstance) => void) {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const db = createTestDb();
    const mock = createMockScheduler();
    const logged = Fastify({ logger: { level: 'error', stream } });
    registerRoutes(logged, {
      db: db.db,
      scheduler: mock,
      getConfig: () => runnerConfigSchema.parse({}),
      descriptor: createRunnerDescriptor(),
    });
    extra?.(logged);
    await logged.ready();
    return {
      logged,
      lines,
      mock,
      close: async () => {
        await logged.close();
        db.cleanup();
      },
    };
  }

  it(
    "logs a trigger failure's cause, never sends it",
    {
      meta: {
        harm: 'secrets',
        catches:
          'The reply to a failed trigger carries the cause, which can hold a token.',
      },
    },
    async () => {
      const ctx = await loggedApp();
      try {
        ctx.mock.triggerJob = vi.fn(() =>
          Promise.reject(new Error('gateway token abc123 rejected')),
        );
        const res = await ctx.logged.inject({
          method: 'POST',
          url: '/jobs/j/run',
        });
        expect(res.statusCode).toBe(500);
        expect(res.body).not.toContain('abc123');
        expect(ctx.lines.join('')).toContain('gateway token abc123 rejected');
      } finally {
        await ctx.close();
      }
    },
  );
});
