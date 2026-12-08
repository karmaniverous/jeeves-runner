/**
 * Tests for the runner toolset (#134): every tool from `createPluginToolset`, named by the catalog convention, with the runner's aliases and `triggerJob`'s 30-minute timeout.
 */

import {
  DEFAULT_FETCH_TIMEOUT_MS,
  type ToolDescriptor,
} from '@karmaniverous/jeeves';
import {
  RUNNER_CATALOG,
  TRIGGER_TIMEOUT_MS,
} from '@karmaniverous/jeeves-runner-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRunnerToolset, RUNNER_TOOLS } from './runnerToolset.js';

const BASE = 'http://localhost:1937';

/** The 20 tool names, in registration order. */
const NAMES = [
  'runner_status',
  'runner_config',
  'runner_config_apply',
  'runner_service',
  'runner_list_jobs',
  'runner_create_job',
  'runner_job_detail',
  'runner_update_job',
  'runner_delete_job',
  'runner_enable_job',
  'runner_disable_job',
  'runner_update_script',
  'runner_trigger_job',
  'runner_job_runs',
  'runner_list_queues',
  'runner_queue_status',
  'runner_queue_peek',
  'runner_list_namespaces',
  'runner_query_state',
  'runner_query_collection',
];

/** A fetch stub answering `body` with `status`. */
const reply = (body: unknown, status = 200) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('createRunnerToolset', () => {
  let tools: Map<string, ToolDescriptor>;

  beforeEach(() => {
    tools = new Map(createRunnerToolset(BASE).map((t) => [t.name, t]));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const call = (name: string, params: Record<string, unknown> = {}) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`no tool ${name}`);
    return tool.execute('call', params);
  };

  it('builds the 4 standard tools and one per runner entry, named <component>_<entry>', () => {
    expect([...tools.keys()]).toEqual(NAMES);
  });

  it('exposes every catalog entry but the standard three as a tool', () => {
    const standard = ['status', 'config', 'configApply'];
    expect(Object.keys(RUNNER_TOOLS).sort()).toEqual(
      RUNNER_CATALOG.entries
        .map((e) => e.name)
        .filter((n) => !standard.includes(n))
        .sort(),
    );
  });

  it.each([
    'runner_jobs',
    'runner_trigger',
    'runner_runs',
    'runner_enable',
    'runner_disable',
  ])('has no %s (renamed, no alias)', (old) => {
    expect(tools.has(old)).toBe(false);
  });

  it.each([
    {
      name: 'runner_trigger_job',
      params: { jobId: 'a' },
      ms: TRIGGER_TIMEOUT_MS,
    },
    {
      name: 'runner_job_runs',
      params: { jobId: 'a' },
      ms: DEFAULT_FETCH_TIMEOUT_MS,
    },
    { name: 'runner_list_jobs', params: {}, ms: DEFAULT_FETCH_TIMEOUT_MS },
  ])('$name aborts after $ms ms', async ({ name, params, ms }) => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    reply({});

    await call(name, params);

    expect(timeout).toHaveBeenCalledExactlyOnceWith(ms);
  });

  it.each([
    {
      name: 'runner_trigger_job',
      params: { jobId: 'a b' },
      method: 'POST',
      path: '/jobs/a%20b/run',
    },
    {
      name: 'runner_job_runs',
      params: { jobId: 'a', limit: 5 },
      method: 'GET',
      path: '/jobs/a/runs?limit=5',
    },
    {
      name: 'runner_enable_job',
      params: { jobId: 'a' },
      method: 'PATCH',
      path: '/jobs/a/enable',
    },
    {
      name: 'runner_delete_job',
      params: { jobId: 'a' },
      method: 'DELETE',
      path: '/jobs/a',
    },
    {
      name: 'runner_queue_status',
      params: { queueName: 'q' },
      method: 'GET',
      path: '/queues/q/status',
    },
    {
      name: 'runner_query_state',
      params: { namespace: 'n' },
      method: 'GET',
      path: '/state/n',
    },
  ])('$name sends $method $path', async ({ name, params, method, path }) => {
    reply({});

    const result = await call(name, params);

    expect(result.isError).toBeUndefined();
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      `${BASE}${path}`,
      expect.objectContaining({ method }),
    );
  });

  it.each([
    ['runner_job_detail', 'jobId'],
    ['runner_trigger_job', 'jobId'],
    ['runner_queue_peek', 'queueName'],
  ])('%s requires %s and refuses a call without it', async (name, alias) => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    expect(tools.get(name)?.parameters).toMatchObject({ required: [alias] });
    const result = await call(name);

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain(alias);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('runner_create_job requires only what a caller must send, and leaves defaults to the service', async () => {
    const parameters = tools.get('runner_create_job')?.parameters as {
      required: string[];
    };
    expect([...parameters.required].sort()).toEqual([
      'id',
      'name',
      'schedule',
      'script',
    ]);
    reply({ ok: true, id: 'a' }, 201);

    const result = await call('runner_create_job', {
      id: 'a',
      name: 'A',
      schedule: '0 * * * *',
      script: '/s.js',
    });

    expect(result.isError).toBeUndefined();
    const init = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(JSON.parse(init?.body as string)).toEqual({
      id: 'a',
      name: 'A',
      schedule: '0 * * * *',
      script: '/s.js',
    });
  });

  it('reports a non-2xx response with its status and body', async () => {
    const body = {
      statusCode: 404,
      code: 'RUNNER_JOB_NOT_FOUND',
      error: 'Not Found',
      message: 'Job not found: a',
    };
    reply(body, 404);

    const result = await call('runner_job_detail', { jobId: 'a' });

    expect(result).toEqual({
      isError: true,
      content: [
        { type: 'text', text: `Error: HTTP 404: ${JSON.stringify(body)}` },
      ],
    });
  });

  it('returns connection guidance when the service is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('fetch failed', {
        cause: Object.assign(new Error('connect ECONNREFUSED'), {
          code: 'ECONNREFUSED',
        }),
      }),
    );

    const result = await call('runner_list_queues');

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('not reachable');
  });

  it('resolves a lazy apiUrl on every call', async () => {
    let url = 'http://a:1';
    const lazy = new Map(
      createRunnerToolset(() => url).map((t) => [t.name, t]),
    );
    reply({ jobs: [] });

    await lazy.get('runner_list_jobs')?.execute('c', {});
    url = 'http://b:2';
    await lazy.get('runner_list_jobs')?.execute('c', {});

    expect(vi.mocked(fetch).mock.calls.map((c) => c[0])).toEqual([
      'http://a:1/jobs',
      'http://b:2/jobs',
    ]);
  });
});
