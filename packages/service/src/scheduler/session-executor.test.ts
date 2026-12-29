/**
 * Tests for session executor.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GatewayClient } from '../gateway/client.js';
import { createGatewayClient } from '../gateway/client.js';
import type { MockGateway } from '../test-utils/gateway.js';
import {
  gatewayFixture,
  gatewaySessionRows,
  startMockGateway,
} from '../test-utils/gateway.js';
import { executeSession } from './session-executor.js';

describe('Session executor on captured gateway responses (#125)', () => {
  let gateway: MockGateway;

  beforeEach(async () => {
    gateway = await startMockGateway();
  });

  afterEach(() => gateway.close());

  /** Spawn returns the key of a listed fixture row (real spawn shape). */
  function spawnAs(key: string): void {
    const body = gatewayFixture('sessions_spawn');
    body.result.details.childSessionKey = key;
    gateway.replies.sessions_spawn = { status: 200, body };
  }

  it.each([
    ['failed', 'error'],
    ['interrupted', 'error'],
    ['killed', 'error'],
    ['timeout', 'timeout'],
  ])(
    'records a session that ended %s as %s',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A session that failed, was killed or timed out is recorded as ok, so nobody is alerted.',
      },
    },
    async (ended, status) => {
      const { list, doneWithTokens } = gatewaySessionRows();
      doneWithTokens.status = ended;
      gateway.replies.sessions_list = { status: 200, body: list };
      spawnAs(doneWithTokens.key);

      const result = await executeSession({
        script: 'Summarise the day',
        jobId: 'session-job',
        timeoutMs: 30_000,
        pollIntervalMs: 10,
        gatewayClient: createGatewayClient({ url: gateway.url, token: 't' }),
      });

      const error = `Session ended with status ${ended}: ${doneWithTokens.key}`;
      expect(result).toMatchObject({
        status,
        tokens: doneWithTokens.totalTokens,
        resultMeta: doneWithTokens.key,
        stdoutTail: '',
        stderrTail: error,
        error,
      });
    },
  );
});

describe('Session executor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it(
    'records a session that could not be started as an error',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A session job is recorded as ok although the gateway is down, so nobody is alerted.',
      },
    },
    async () => {
      const mockGateway: GatewayClient = {
        spawnSession: vi.fn().mockRejectedValue(new Error('refused')),
        isSessionComplete: vi.fn(),
        getSessionInfo: vi.fn(),
        getSessionHistory: vi.fn(),
      };

      const result = await executeSession({
        script: 'Summarise the day',
        jobId: 'session-job',
        gatewayClient: mockGateway,
      });

      expect(result).toMatchObject({ status: 'error', error: 'refused' });
    },
  );

  it(
    'handles timeout',
    {
      meta: {
        harm: 'outage',
        catches:
          'A session that never ends is waited for without limit and holds a run slot for good.',
      },
    },
    async () => {
      const mockGateway: GatewayClient = {
        spawnSession: vi.fn().mockResolvedValue({
          sessionKey: 'test-key',
          runId: 'test-run',
        }),
        isSessionComplete: vi.fn().mockResolvedValue(false), // Never completes
        getSessionInfo: vi.fn(),
        getSessionHistory: vi.fn(),
      };

      const result = await executeSession({
        script: 'Long running task',
        jobId: 'timeout-job',
        timeoutMs: 100,
        pollIntervalMs: 10, // Very short timeout
        gatewayClient: mockGateway,
      });

      expect(result.status).toBe('timeout');
      expect(result.error).toContain('timed out');
    },
  );
});
