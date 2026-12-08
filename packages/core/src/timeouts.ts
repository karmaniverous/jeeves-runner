/**
 * Client timeouts the runner's clients share: `TRIGGER_TIMEOUT_MS`, the wait for `POST /jobs/:id/run` (`triggerJob`), used by the SDK and the plugin's `runner_trigger_job` tool. Pure data.
 *
 * @module timeouts
 */

/**
 * Default client timeout of `triggerJob`: 30 minutes (DD#79). The route
 * answers when the job finishes. A client timeout never stops the job: it
 * runs on to its own `timeout_ms`.
 */
export const TRIGGER_TIMEOUT_MS = 30 * 60_000;
