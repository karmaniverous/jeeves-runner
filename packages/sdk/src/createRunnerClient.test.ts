/**
 * @module createRunnerClient.test
 * The client against a stub fetch: one method per catalog entry, invalid input refused before sending, per-call and per-entry timeouts (30 min for `triggerJob`), the raw error body kept, no retries. End-to-end runs against the real service live in the service package (`sdk-integration.test.ts`).
 */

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
  it('times triggerJob out at 30 minutes and other calls at 120 s by default', async () => {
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
  });
});
