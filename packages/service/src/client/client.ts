/**
 * Job client library for runner jobs. Provides state and queue operations. Opens its own DB connection via JR_DB_PATH env var.
 *
 * @module
 */

import type { DatabaseSync } from 'node:sqlite';

import { closeConnection, createConnection } from '../db/connection.js';
import type { QueueItem } from './queue-ops.js';
import { createQueueOps } from './queue-ops.js';
import { createCollectionOps, createStateOps } from './state-ops.js';

export type { QueueItem };

/** Client interface for job scripts to interact with runner state and queues. */
export interface RunnerClient {
  /** Retrieve a state value by namespace and key. Returns null if not found or expired. */
  getState(namespace: string, key: string): string | null;
  /** Set or update a state value with optional TTL (e.g., '30d', '24h', '60m'). */
  setState(
    namespace: string,
    key: string,
    value: string,
    options?: {
      /** How long until the value expires: a whole number and `d`, `h` or `m` (minutes); anything else throws. Without it (or with an empty string) a new value never expires, and one that has not expired yet keeps the expiry it had. */
      ttl?: string;
    },
  ): void;
  /** Delete a state value by namespace and key. */
  deleteState(namespace: string, key: string): void;
  /** Check if a state item exists in a collection. */
  hasItem(namespace: string, key: string, itemKey: string): boolean;
  /** Retrieve a state item value from a collection. Returns null if not found. */
  getItem(namespace: string, key: string, itemKey: string): string | null;
  /** Set or update a state item in a collection. Value is optional (for existence-only tracking). Auto-creates parent state row if needed. */
  setItem(
    namespace: string,
    key: string,
    itemKey: string,
    value?: string,
  ): void;
  /** Delete a state item from a collection. */
  deleteItem(namespace: string, key: string, itemKey: string): void;
  /** Count state items in a collection. */
  countItems(namespace: string, key: string): number;
  /** Delete oldest items keeping only keepCount newest (by updated_at). Returns number deleted. */
  pruneItems(namespace: string, key: string, keepCount: number): number;
  /** List item_key values ordered by updated_at. Default order is desc. */
  listItemKeys(
    namespace: string,
    key: string,
    options?: {
      /** Most keys to return. Absent or 0 returns all of them. */
      limit?: number;
      /** By last update: `desc` (default) is newest first, `asc` oldest first. */
      order?: 'asc' | 'desc';
    },
  ): string[];
  /** Add an item to a queue with optional priority and max attempts. Returns the queue item ID, or -1 if skipped due to deduplication. */
  enqueue(
    queue: string,
    payload: unknown,
    options?: {
      /** Higher is claimed first; items of equal priority go oldest first. Default 0. */
      priority?: number;
      /** Times the item may be claimed, the first included, before a failure is final. Default: the queue's own setting, or 1 if the queue isn't defined. */
      maxAttempts?: number;
    },
  ): number;
  /**
   * Claim and retrieve items from a queue for processing. Returns array of queue items with id and payload.
   * @param queue - Queue name
   * @param count - Number of items to dequeue (default 1)
   */
  dequeue(queue: string, count?: number): QueueItem[];
  /** Mark a queue item as successfully completed. */
  done(queueItemId: number): void;
  /** Mark a queue item as failed with optional error message. Retries if under max_attempts, else dead-letters. */
  fail(queueItemId: number, error?: string): void;
  /** Close the database connection. */
  close(): void;
}

/**
 * Create a runner client for job scripts. Opens its own DB connection.
 */
export function createClient(dbPath?: string): RunnerClient {
  const path = dbPath ?? process.env.JR_DB_PATH;
  if (!path)
    throw new Error(
      'DB path required (provide dbPath or set JR_DB_PATH env var)',
    );

  const db: DatabaseSync = createConnection(path);
  const stateOps = createStateOps(db);
  const collectionOps = createCollectionOps(db);
  const queueOps = createQueueOps(db);

  return {
    ...stateOps,
    ...collectionOps,
    ...queueOps,

    close(): void {
      closeConnection(db);
    },
  };
}
