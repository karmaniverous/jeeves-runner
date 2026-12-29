/**
 * Tests for the Gateway client against responses captured from a live
 * gateway (see `fixtures/README.md`). The mock gateway replays a fixture per
 * tool; tests that need a variant derive it from a fixture so the
 * surrounding structure stays real.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { MockGateway } from '../test-utils/gateway.js';
import {
  gatewayFixture,
  gatewaySessionRows,
  startMockGateway,
} from '../test-utils/gateway.js';
import { createGatewayClient, type GatewayClient } from './client.js';

describe('Gateway client', () => {
  let gateway: MockGateway;
  let client: GatewayClient;

  beforeAll(async () => {
    gateway = await startMockGateway();
    client = createGatewayClient({
      url: gateway.url,
      token: 'test-token',
    });
  });

  afterAll(() => gateway.close());

  beforeEach(() => {
    gateway.reset();
  });

  describe('spawnSession', () => {
    it(
      'returns childSessionKey and runId from result.details',
      {
        meta: {
          harm: 'money',
          catches:
            'The reply of every session job also wakes the main session, which pays for tokens each time.',
        },
      },
      async () => {
        const { details } = gatewayFixture('sessions_spawn').result;

        const result = await client.spawnSession('Test task', {
          label: 'test-label',
          thinking: 'low',
          runTimeoutSeconds: 300,
        });

        expect(result).toEqual({
          sessionKey: details.childSessionKey,
          runId: details.runId,
        });
        expect(gateway.requests[0]).toMatchObject({
          headers: { authorization: 'Bearer test-token' },
          tool: 'sessions_spawn',
          args: {
            task: 'Test task',
            label: 'test-label',
            thinking: 'low',
            runTimeoutSeconds: 300,
            expectsCompletionMessage: false,
          },
        });
      },
    );
  });

  describe('isSessionComplete', () => {
    it(
      'is false for a listed running session',
      {
        meta: {
          harm: 'silent-failure',
          catches:
            'A session that is still running counts as finished, so its job is recorded as ok before the work is done.',
        },
      },
      async () => {
        const { running } = gatewaySessionRows();

        expect(await client.isSessionComplete(running.key)).toBe(false);
        expect(gateway.requests.map((r) => r.tool)).toEqual(['sessions_list']);
      },
    );

    it(
      'falls back to history: a turn waiting on a tool is not complete',
      {
        meta: {
          harm: 'silent-failure',
          catches:
            'A long session that is waiting for a tool counts as finished, so its job is recorded as ok before the work is done.',
        },
      },
      async () => {
        const body = gatewayFixture('sessions_history.done');
        const messages = body.result.details.messages as unknown[];
        body.result.details.messages = messages.slice(0, 1); // stopReason toolUse
        gateway.replies.sessions_history = { status: 200, body };

        expect(await client.isSessionComplete('agent:main:subagent:aged')).toBe(
          false,
        );
      },
    );
  });
});
