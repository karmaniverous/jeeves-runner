/**
 * Job scheduler. Loads enabled jobs, registers schedules (cron or rrstack), manages execution, respects overlap policies and concurrency limits.
 *
 * @module
 */

import type { DatabaseSync } from 'node:sqlite';

import type { Logger } from 'pino';

import type { GatewayClient } from '../gateway/client.js';
import type { Notifier } from '../notify/slack.js';
import type { RunnerConfig } from '../schemas/config.js';
import { createSchedulerAlerts } from './alerts.js';
import type { JobRow } from './cron-registry.js';
import { createCronRegistry } from './cron-registry.js';
import { JobNotFoundError, MaxConcurrencyError } from './errors.js';
import type { ExecutionResult } from './executor.js';
import type { executeJob } from './executor.js';
import { createRunRepository } from './run-repository.js';
import { executeSession } from './session-executor.js';

/** Scheduler dependencies. */
export interface SchedulerDeps {
  /** SQLite database connection. */
  db: DatabaseSync;
  /** Job executor function. */
  executor: typeof executeJob;
  /** Notification service for job completion events. */
  notifier: Notifier;
  /** Runner configuration. */
  config: RunnerConfig;
  /** Logger instance. */
  logger: Logger;
  /** Optional Gateway client for session-type jobs. */
  gatewayClient?: GatewayClient;
}

/** Scheduler interface for managing job schedules and execution. */
export interface Scheduler {
  /** Initialize and start the scheduler, loading all enabled jobs. */
  start(): void;
  /** Stop the scheduler and gracefully wait for running jobs to complete. */
  stop(): Promise<void>;
  /** Manually trigger a job by ID, bypassing the schedule. */
  triggerJob(jobId: string): Promise<ExecutionResult>;
  /** Force an immediate reconciliation of job schedules with the database. */
  reconcileNow(): void;
  /** The job id of each run in progress: a job with two runs is listed twice. */
  getRunningJobs(): string[];
  /** Get list of job IDs that failed to register cron schedules. */
  getFailedRegistrations(): string[];
}

// JobRow is imported from cron-registry

/**
 * The result recorded for a run whose execution threw instead of returning a
 * result: status `error` with the thrown error's message.
 *
 * @param err - What execution threw.
 * @param startedAt - `Date.now()` when execution started.
 * @returns The result to finish the run with.
 */
export function thrownResult(err: unknown, startedAt: number): ExecutionResult {
  return {
    status: 'error',
    exitCode: null,
    durationMs: Date.now() - startedAt,
    tokens: null,
    resultMeta: null,
    stdoutTail: '',
    stderrTail: '',
    error: err instanceof Error ? err.message : String(err),
  };
}

/**
 * Create the job scheduler. Manages cron schedules, job execution, overlap policies, and notifications.
 */
export function createScheduler(deps: SchedulerDeps): Scheduler {
  const { db, executor, notifier, config, logger, gatewayClient } = deps;
  /** Job id by run id: one job can have several runs at once. */
  const runningRuns = new Map<number, string>();

  const cronRegistry = createCronRegistry({
    db,
    logger,
    onScheduledRun: (job) => {
      void onScheduledRun(job);
    },
  });

  const runRepository = createRunRepository(db);

  let reconcileInterval: NodeJS.Timeout | null = null;

  const { resolveChannels, alertFailure } = createSchedulerAlerts({
    notifier,
    config,
    logger,
  });

  /**
   * Send a finished run's success or failure alert to the job's resolved
   * channels (DD#77). Never throws: `dispatchResult` logs a failed send, and
   * anything else is logged here, so an alert can't mask a run's outcome.
   */
  async function notifyResult(
    job: JobRow,
    result: ExecutionResult,
  ): Promise<void> {
    try {
      const { onSuccess, onFailure } = resolveChannels(job);
      await notifier.dispatchResult(
        result,
        job.name,
        onSuccess,
        onFailure,
        logger,
      );
    } catch (notifyErr) {
      logger.error(
        { jobId: job.id, err: notifyErr },
        'Failed to send the run notification',
      );
    }
  }

  /**
   * Finish a run's record. Never throws: the run is over, so a failure to
   * record it may neither hide its outcome nor stop its alert.
   */
  function recordResult(job: JobRow, runId: number, result: ExecutionResult) {
    try {
      runRepository.finishRun(runId, result);
    } catch (err) {
      logger.error(
        { jobId: job.id, runId, status: result.status, err },
        'Failed to record the finished run',
      );
    }
  }

  /** Execute a job: create run record, run script, update record, send notifications. */
  async function runJob(
    job: JobRow,
    trigger: string,
  ): Promise<ExecutionResult> {
    const {
      id,
      script,
      type,
      timeout_ms,
      source_type,
      env: envJson,
      args: argsJson,
    } = job;

    // Parse per-job env and args from JSON TEXT columns (script-type jobs only)
    let jobEnv: Record<string, string> | undefined;
    let jobArgs: string[] | undefined;
    if (type === 'script') {
      try {
        if (envJson) jobEnv = JSON.parse(envJson) as Record<string, string>;
        if (argsJson) jobArgs = JSON.parse(argsJson) as string[];
      } catch (err) {
        logger.warn(
          { jobId: id, err },
          'Failed to parse job env/args JSON, ignoring',
        );
      }
    }

    // Check concurrency limit
    if (runningRuns.size >= config.maxConcurrency) {
      logger.warn({ jobId: id }, 'Max concurrency reached, skipping job');
      throw new MaxConcurrencyError();
    }

    let runId: number;
    try {
      runId = runRepository.createRun(id, trigger);
    } catch (err) {
      // The job doesn't run: alert it like any other run that can't start.
      await notifyResult(job, thrownResult(err, Date.now()));
      throw err;
    }
    runningRuns.set(runId, id);
    logger.info({ jobId: id, runId, trigger, type }, 'Starting job');

    try {
      const startedAt = Date.now();
      let result: ExecutionResult;
      try {
        // Route based on job type
        if (type === 'session') {
          if (!gatewayClient) {
            throw new Error(
              'Session job requires Gateway client (gatewayUrl/gatewayApiKey not configured)',
            );
          }
          result = await executeSession({
            script,
            jobId: id,
            timeoutMs: timeout_ms ?? undefined,
            gatewayClient,
          });
        } else {
          // Default to script executor
          result = await executor({
            script,
            dbPath: config.dbPath,
            jobId: id,
            runId,
            timeoutMs: timeout_ms ?? undefined,
            sourceType: source_type ?? 'path',
            runners: config.runners,
            jobEnv,
            jobArgs,
          });
        }
      } catch (err) {
        // The run row exists: finish it with the error, so the run keeps its
        // own cause (a manual trigger's caller gets RUNNER_TRIGGER_FAILED),
        // and alert it like any other error run (#137). Neither a failure to
        // record nor a failed alert may hide the original error.
        const thrown = thrownResult(err, startedAt);
        recordResult(job, runId, thrown);
        await notifyResult(job, thrown);
        throw err;
      }

      recordResult(job, runId, result);
      logger.info({ jobId: id, runId, status: result.status }, 'Job finished');

      await notifyResult(job, result);

      return result;
    } finally {
      runningRuns.delete(runId);
    }
  }

  /**
   * Record and alert a scheduled run dropped because `maxConcurrency` is
   * reached (#113, DD#73). Not retried.
   */
  function recordConcurrencySkip(job: JobRow): void {
    const running = Array.from(runningRuns.values());
    const reason = `max_concurrency: ${String(running.length)}/${String(config.maxConcurrency)} running (${running.join(', ')})`;
    try {
      runRepository.recordSkippedRun(job.id, 'schedule', reason);
    } catch (err) {
      // Thrown further, it would end the process, and the alert would be lost.
      logger.error({ jobId: job.id, err }, 'Failed to record the skipped run');
    }
    logger.warn(
      { jobId: job.id, running },
      'Max concurrency reached, scheduled run skipped',
    );
    const channel = resolveChannels(job).onFailure;
    if (channel) {
      alertFailure(job.name, `Scheduled run skipped: ${reason}`, channel);
    }
  }

  /** Handle scheduled job fire. */
  async function onScheduledRun(job: JobRow): Promise<void> {
    const { id, overlap_policy } = job;

    // Check overlap policy
    if (Array.from(runningRuns.values()).includes(id)) {
      if (overlap_policy === 'skip') {
        logger.info(
          { jobId: id },
          'Job already running, skipping (overlap_policy=skip)',
        );
        return;
      }
      // 'allow' policy: proceed
    }

    if (runningRuns.size >= config.maxConcurrency) {
      recordConcurrencySkip(job);
      return;
    }

    await runJob(job, 'schedule').catch((err: unknown) => {
      logger.error({ jobId: id, err }, 'Job execution failed');
    });
  }

  // Cron registration and reconciliation are handled by cronRegistry.

  return {
    start(): void {
      const { totalEnabled, failedIds } = cronRegistry.reconcile();

      logger.info({ count: totalEnabled }, 'Loading jobs');

      if (failedIds.length > 0) {
        const ok = totalEnabled - failedIds.length;
        logger.warn(
          { failed: failedIds.length, total: totalEnabled },
          `${String(failedIds.length)} of ${String(totalEnabled)} jobs failed to register`,
        );
        const message = `⚠️ jeeves-runner started: ${String(ok)}/${String(totalEnabled)} jobs scheduled, ${String(failedIds.length)} failed: ${failedIds.join(', ')}`;
        const channel = config.notifications.defaultOnFailure;
        if (channel) {
          alertFailure('jeeves-runner', message, channel);
        }
      }

      if (reconcileInterval === null && config.reconcileIntervalMs > 0) {
        reconcileInterval = setInterval(() => {
          try {
            cronRegistry.reconcile();
          } catch (err: unknown) {
            logger.error({ err }, 'Reconciliation failed');
          }
        }, config.reconcileIntervalMs);
      }
    },

    async stop(): Promise<void> {
      logger.info('Stopping scheduler');

      if (reconcileInterval) {
        clearInterval(reconcileInterval);
        reconcileInterval = null;
      }

      // Stop all crons
      cronRegistry.stopAll();

      // Wait for running jobs (with timeout)
      const deadline = Date.now() + config.shutdownGraceMs;
      while (runningRuns.size > 0 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (runningRuns.size > 0) {
        logger.warn(
          { count: runningRuns.size },
          'Forced shutdown with running jobs',
        );
      }
    },

    async triggerJob(jobId: string): Promise<ExecutionResult> {
      const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId) as
        JobRow | undefined;

      if (!job) throw new JobNotFoundError(jobId);
      return runJob(job, 'manual');
    },

    reconcileNow(): void {
      cronRegistry.reconcile();
    },

    getRunningJobs(): string[] {
      return Array.from(runningRuns.values());
    },

    getFailedRegistrations(): string[] {
      return cronRegistry.getFailedRegistrations();
    },
  };
}
