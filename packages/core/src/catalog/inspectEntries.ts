/**
 * The runner catalog's queue and state inspection entries (spec 4B.2 entries 14-19), in catalog order. JSONPath responses are a strict `{ result, count }` listed before the open body, so a state map is never read as one. Pure.
 *
 * @module catalog/inspectEntries
 */

import { z } from 'zod';

import { limitQuery, pathQuery, route } from './route.js';
import {
  collectionBodySchema,
  jsonPathResultSchema,
  queuePeekItemSchema,
  queueStatusSchema,
} from './rows.js';

/** The queue and state entries. */
export const INSPECT_ENTRIES = [
  {
    ...route('listQueues', 'GET', '/queues', 'read'),
    /** The queues that hold items, whatever the items' status. */
    response: z.object({
      /** Queue names. One is null when items have no queue: the column was added by a migration and is nullable. */
      queues: z.array(z.string().nullable()),
    }),
  },
  {
    ...route('queueStatus', 'GET', '/queues/:name/status', 'read'),
    /** The queue to count. An unknown name is not an error: its counts are 0. */
    params: z.object({
      /** Queue name. */
      name: z.string().describe('Queue name to inspect.'),
    }),
    /** Item counts by status; items already done are not counted. */
    response: queueStatusSchema,
  },
  {
    ...route('queuePeek', 'GET', '/queues/:name/peek', 'read'),
    /** The queue to look into. An unknown name gives no items. */
    params: z.object({
      /** Queue name. */
      name: z.string().describe('Queue name to peek.'),
    }),
    /** How many items to return. */
    query: z.object({
      /** Maximum items (default 10). */
      limit: limitQuery('Maximum items to return (default 10).'),
    }),
    /** The next items in line. Looking does not claim them. */
    response: z.object({
      /** Pending items only, in the order they will be claimed: highest priority first, then oldest. */
      items: z.array(queuePeekItemSchema),
    }),
  },
  {
    ...route('listNamespaces', 'GET', '/state', 'read'),
    /** The namespaces that hold state. */
    response: z.object({
      /** Namespace names, including those whose values have all expired but not been cleaned up yet. */
      namespaces: z.array(z.string()),
    }),
  },
  {
    ...route('queryState', 'GET', '/state/:namespace', 'read'),
    /** The namespace to read. An unknown one gives an empty map. */
    params: z.object({
      /** State namespace. */
      namespace: z.string().describe('State namespace to query.'),
    }),
    /** An optional filter over the map. */
    query: z.object({
      /** JSONPath over the namespace's key-value map. */
      path: pathQuery(),
    }),
    /** With `path`, the matches; without it, a map of each key to its value (null for a key that only holds collection items). */
    response: z.union([
      jsonPathResultSchema,
      z.record(z.string(), z.string().nullable()),
    ]),
  },
  {
    ...route('queryCollection', 'GET', '/state/:namespace/:key', 'read'),
    /** The key to read. An unknown one gives a null `value` and no items. */
    params: z.object({
      /** State namespace. */
      namespace: z.string().describe('State namespace.'),
      /** Collection key. */
      key: z.string().describe('Collection key within the namespace.'),
    }),
    /** Which items to return, and an optional filter applied after that. */
    query: z.object({
      /** Maximum items (default 100). */
      limit: limitQuery('Maximum items to return (default 100).'),
      /** Sort order by last update. */
      order: z
        .enum(['asc', 'desc'])
        .optional()
        .describe('Sort by last update: "asc" or "desc" (default).'),
      /** JSONPath over the collection body. */
      path: pathQuery(),
    }),
    /** With `path`, the matches; without it, the key's own value and its items. */
    response: z.union([jsonPathResultSchema, collectionBodySchema]),
  },
] as const;
