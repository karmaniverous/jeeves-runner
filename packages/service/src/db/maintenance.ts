/**
 * Database maintenance tasks: run retention pruning and expired state cleanup.
 *
 * @module
 */

import type { DatabaseSync } from 'node:sqlite';

import type { Logger } from 'pino';

import { EXPIRED_STATE } from './state-expiry.js';

/** Configuration for maintenance tasks. */
export interface MaintenanceConfig {
  /** Number of days to retain completed run records before pruning. */
  runRetentionDays: number;
  /** Interval in milliseconds between maintenance task runs. */
  stateCleanupIntervalMs: number;
}

/** Maintenance controller with start/stop lifecycle. */
export interface Maintenance {
  /** Start maintenance tasks (runs immediately, then on interval). */
  start(): void;
  /** Stop maintenance task interval. */
  stop(): void;
  /** Run all maintenance tasks immediately (useful for testing and startup). */
  runNow(): void;
}

/** Delete runs older than the configured retention period. */
function pruneOldRuns(db: DatabaseSync, days: number, logger: Logger): void {
  const result = db
    .prepare(
      `DELETE FROM runs WHERE started_at < datetime('now', '-' || ? || ' days')`,
    )
    .run(days);
  if (result.changes > 0) {
    logger.info({ deleted: result.changes }, 'Pruned old runs');
  }
}

/** True for a `state` row that collection items refer to. */
const HAS_ITEMS = `EXISTS (
  SELECT 1 FROM state_items
  WHERE state_items.namespace = state.namespace AND state_items.key = state.key
)`;

/**
 * Delete expired state entries. One that has collection items only loses its
 * value and expiry, since the items refer to it and don't expire. A key without
 * items that expires between the two statements waits for the next cleanup.
 */
function cleanExpiredState(db: DatabaseSync, logger: Logger): void {
  const deleted = db
    .prepare(`DELETE FROM state WHERE ${EXPIRED_STATE} AND NOT ${HAS_ITEMS}`)
    .run().changes;
  const cleared = db
    .prepare(
      `UPDATE state SET value = NULL, expires_at = NULL WHERE ${EXPIRED_STATE} AND ${HAS_ITEMS}`,
    )
    .run().changes;
  if (deleted > 0 || cleared > 0) {
    logger.info({ deleted, cleared }, 'Cleaned expired state entries');
  }
}

/** Prune old queue items based on per-queue retention settings. */
function pruneOldQueueItems(db: DatabaseSync, logger: Logger): void {
  const result = db
    .prepare(
      `DELETE FROM queue_items 
       WHERE status IN ('done', 'failed') 
       AND finished_at < datetime('now', '-' || 
         COALESCE(
           (SELECT retention_days FROM queues WHERE queues.id = queue_items.queue_id),
           7
         ) || ' days')`,
    )
    .run();
  if (result.changes > 0) {
    logger.info({ deleted: result.changes }, 'Pruned old queue items');
  }
}

/**
 * Create the maintenance controller. Runs cleanup tasks on startup and at configured intervals.
 */
export function createMaintenance(
  db: DatabaseSync,
  config: MaintenanceConfig,
  logger: Logger,
): Maintenance {
  let interval: NodeJS.Timeout | null = null;

  function runAll(): void {
    pruneOldRuns(db, config.runRetentionDays, logger);
    cleanExpiredState(db, logger);
    pruneOldQueueItems(db, logger);
  }

  return {
    start(): void {
      // Run immediately on startup
      runAll();
      // Then run periodically
      interval = setInterval(() => {
        try {
          runAll();
        } catch (err) {
          // Thrown here, it would end the process, and with it every run.
          logger.error({ err }, 'Maintenance failed; trying again next time');
        }
      }, config.stateCleanupIntervalMs);
    },

    stop(): void {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    },

    runNow(): void {
      runAll();
    },
  };
}
