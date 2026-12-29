/** How long a tool waits for the runner: 30 minutes for `triggerJob`. */

import {
  DEFAULT_FETCH_TIMEOUT_MS,
  type ToolDescriptor,
} from '@karmaniverous/jeeves';
import { TRIGGER_TIMEOUT_MS } from '@karmaniverous/jeeves-runner-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRunnerToolset } from './runnerToolset.js';

const BASE = 'http://localhost:1937';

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
  ])(
    '$name aborts after $ms ms',
    {
      meta: {
        harm: 'unwanted-run',
        catches:
          "The agent's trigger tool reports a long job as failed while it is still running, so it is started a second time.",
      },
    },
    async ({ name, params, ms }) => {
      const timeout = vi.spyOn(AbortSignal, 'timeout');
      reply({});

      await call(name, params);

      expect(timeout).toHaveBeenCalledExactlyOnceWith(ms);
    },
  );
});
