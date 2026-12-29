/** How long the client waits for the runner: 30 minutes for `triggerJob`. */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createRunnerClient } from './createRunnerClient.js';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const RESULT = {
  status: 'ok',
  exitCode: 0,
  durationMs: 1,
  tokens: null,
  resultMeta: null,
  stdoutTail: '',
  stderrTail: '',
  error: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createRunnerClient', () => {
  it(
    'times triggerJob out at 30 minutes and other calls at 120 s by default',
    {
      meta: {
        harm: 'unwanted-run',
        catches:
          'A caller is told that a long job failed while it is still running, and starts it a second time.',
      },
    },
    async () => {
      const timeout = vi.spyOn(AbortSignal, 'timeout');
      const fetchImpl = vi.fn((url: string) =>
        Promise.resolve(
          url.endsWith('/run') ? json({ result: RESULT }) : json({ jobs: [] }),
        ),
      );
      const client = createRunnerClient({
        baseUrl: 'http://x',
        fetch: fetchImpl,
      });
      await client.triggerJob({ id: 'a' });
      expect(timeout).toHaveBeenLastCalledWith(1_800_000);
      await client.listJobs();
      expect(timeout).toHaveBeenLastCalledWith(120_000);
    },
  );
});
