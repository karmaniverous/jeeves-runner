/**
 * Tests for Slack notification module.
 */

import { fetchJson } from '@karmaniverous/jeeves';
import { describe, expect, it, type Mock, vi } from 'vitest';

import { createNotifier } from './slack.js';

vi.mock('@karmaniverous/jeeves', () => ({
  fetchJson: vi.fn().mockResolvedValue({ ok: true }),
}));

const mockFetchJson = fetchJson as Mock;

describe('createNotifier', () => {
  it(
    'should warn and skip when no token configured',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'Without a Slack token alerts are dropped and the log says nothing about it.',
      },
    },
    async () => {
      const notifier = createNotifier({ slackToken: null });
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      await notifier.notifySuccess('Test Job', 5000, 'C123');
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('skipping success notification'),
      );

      await notifier.notifyFailure('Test Job', 5000, 'boom', 'C123');
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('skipping failure notification'),
      );

      warnSpy.mockRestore();
    },
  );

  describe('dispatchResult', () => {
    it(
      'should dispatch failure notification when status!=ok and onFailure set',
      {
        meta: {
          harm: 'silent-failure',
          catches:
            "A failed run's alert goes to the channel for successes, where nobody looks for it.",
        },
      },
      async () => {
        const notifier = createNotifier({ slackToken: 'xoxb-test' });
        const logger = { error: vi.fn() };

        await notifier.dispatchResult(
          { status: 'error', durationMs: 5000, error: 'boom' },
          'Job1',
          'C-success',
          'C-failure',
          logger,
        );

        expect(mockFetchJson).toHaveBeenCalledWith(
          'https://slack.com/api/chat.postMessage',
          expect.objectContaining({
            body: expect.stringMatching(/C-failure.*boom/) as string,
          }),
        );
      },
    );

    it(
      'logs an alert that Slack refuses with HTTP 200',
      {
        meta: {
          harm: 'silent-failure',
          catches:
            'An alert that Slack refuses is dropped and nothing says so.',
        },
      },
      async () => {
        const notifier = createNotifier({ slackToken: 'xoxb-test' });
        const logger = { error: vi.fn() };
        mockFetchJson.mockResolvedValueOnce({
          ok: false,
          error: 'channel_not_found',
        });

        await notifier.dispatchResult(
          { status: 'error', durationMs: 5000, error: 'boom' },
          'Job1',
          null,
          'C-failure',
          logger,
        );

        expect(logger.error).toHaveBeenCalledOnce();
      },
    );
  });
});
