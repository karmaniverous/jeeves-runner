/**
 * Slack notification module. Sends job completion/failure messages via Slack Web API (chat.postMessage). Falls back gracefully if no token.
 *
 * @module
 */

import { fetchJson } from '@karmaniverous/jeeves';
import { z } from 'zod';

/** Notification configuration. */
export interface NotifyConfig {
  /** Slack bot token for posting messages (null if not configured). */
  slackToken: string | null;
}

/** Logger subset used by the notifier. */
export interface NotifyLogger {
  /** Log an error with structured context. */
  error(obj: Record<string, unknown>, msg: string): void;
}

/** Notifier interface for job completion events. */
export interface Notifier {
  /** Send a success notification to a Slack channel. */
  notifySuccess(
    jobName: string,
    durationMs: number,
    channel: string,
  ): Promise<void>;
  /** Send a failure notification to a Slack channel. */
  notifyFailure(
    jobName: string,
    durationMs: number,
    error: string | null,
    channel: string,
  ): Promise<void>;
  /** Dispatch notification based on execution result and per-job channel config. */
  dispatchResult(
    result: {
      /** The run's outcome: `ok` goes to `onSuccess`, anything else to `onFailure`. */
      status: string;
      /** How long the run took, in milliseconds; the message shows seconds. */
      durationMs: number;
      /** Added to the end of a failure message; null when there is nothing to add. */
      error: string | null;
    },
    jobName: string,
    onSuccess: string | null,
    onFailure: string | null,
    logger: NotifyLogger,
  ): Promise<void>;
}

/** What Slack answers: a refused message comes as HTTP 200 with `ok: false`. */
const slackReplySchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
});

/**
 * Post a message to Slack via chat.postMessage API.
 *
 * @throws Error naming the channel and Slack's reason when Slack refuses it.
 */
async function postToSlack(
  token: string,
  channel: string,
  text: string,
): Promise<void> {
  const reply = await fetchJson('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ channel, text }),
  });
  const { ok, error } = slackReplySchema.parse(reply);
  if (!ok) {
    throw new Error(
      `Slack refused the message to ${channel}: ${error ?? 'no reason given'}`,
    );
  }
}

/**
 * Create a notifier that sends Slack messages for job events. If no token, logs warning and returns silently.
 */
export function createNotifier(config: NotifyConfig): Notifier {
  const { slackToken } = config;

  return {
    async notifySuccess(
      jobName: string,
      durationMs: number,
      channel: string,
    ): Promise<void> {
      if (!slackToken) {
        console.warn(
          `No Slack token configured \u2014 skipping success notification for ${jobName}`,
        );
        return;
      }
      const durationSec = (durationMs / 1000).toFixed(1);
      const text = `\u2705 *${jobName}* completed (${durationSec}s)`;
      await postToSlack(slackToken, channel, text);
    },

    async notifyFailure(
      jobName: string,
      durationMs: number,
      error: string | null,
      channel: string,
    ): Promise<void> {
      if (!slackToken) {
        console.warn(
          `No Slack token configured \u2014 skipping failure notification for ${jobName}`,
        );
        return;
      }
      const durationSec = (durationMs / 1000).toFixed(1);
      const errorMsg = error ? `: ${error}` : '';
      const text = `\u274c *${jobName}* failed (${durationSec}s)${errorMsg}`;
      await postToSlack(slackToken, channel, text);
    },

    async dispatchResult(
      result: { status: string; durationMs: number; error: string | null },
      jobName: string,
      onSuccess: string | null,
      onFailure: string | null,
      logger: NotifyLogger,
    ): Promise<void> {
      if (result.status === 'ok' && onSuccess) {
        await this.notifySuccess(jobName, result.durationMs, onSuccess).catch(
          (err: unknown) => {
            logger.error({ jobName, err }, 'Success notification failed');
          },
        );
      } else if (result.status !== 'ok' && onFailure) {
        await this.notifyFailure(
          jobName,
          result.durationMs,
          result.error,
          onFailure,
        ).catch((err: unknown) => {
          logger.error({ jobName, err }, 'Failure notification failed');
        });
      }
    },
  };
}
