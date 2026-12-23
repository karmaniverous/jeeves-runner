/**
 * The original endpoint list of the jeeves-runner API (name, method, path,
 * description), superseded by `RUNNER_CATALOG` and kept for existing
 * consumers until a breaking core release (DD#86). A test holds the two in
 * step by name, method and path.
 *
 * @remarks
 * Only the deprecated aliases are exported, so the package entry re-exports
 * this module with `export *` (a named re-export of a deprecated symbol fails
 * `no-deprecated`); the list and its types are module-internal.
 *
 * @module endpoints
 */

import { ENDPOINT_DESCRIPTIONS } from './descriptions.js';

/** HTTP methods used by the API. */
type Method = 'DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT';

/** Descriptor for a single API endpoint. */
interface Descriptor {
  /** Unique endpoint identifier (camelCase). */
  name: string;
  /** HTTP method. */
  method: Method;
  /** URL path pattern (e.g. '/jobs/:id'). */
  path: string;
  /** Human-readable description of the endpoint's purpose. */
  description: string;
}

/**
 * An entry of the endpoint list, with every value kept as a literal type.
 *
 * @param name - Endpoint name.
 * @param method - HTTP method.
 * @param path - Route path.
 * @param description - What the endpoint does.
 * @returns The entry.
 */
const endpoint = <
  const N extends string,
  const M extends Method,
  const P extends string,
  const D extends string,
>(
  name: N,
  method: M,
  path: P,
  description: D,
) =>
  ({
    /** Same as the name of the endpoint's `RUNNER_CATALOG` entry. */
    name,
    /** HTTP method; `path` alone does not identify an endpoint. */
    method,
    /** Route path from the service root, with parameters as `:name`. */
    path,
    /** What the endpoint does, in the catalog's words except for the three standard endpoints. */
    description,
  }) as const;

/** The endpoint list. */
const ENDPOINTS = [
  endpoint(
    'status',
    'GET',
    '/status',
    'Unified status: version, uptime, total/running jobs, failed registrations, OK/error counts last hour',
  ),
  endpoint('listJobs', 'GET', '/jobs', ENDPOINT_DESCRIPTIONS.listJobs),
  endpoint('createJob', 'POST', '/jobs', ENDPOINT_DESCRIPTIONS.createJob),
  endpoint('jobDetail', 'GET', '/jobs/:id', ENDPOINT_DESCRIPTIONS.jobDetail),
  endpoint('updateJob', 'PATCH', '/jobs/:id', ENDPOINT_DESCRIPTIONS.updateJob),
  endpoint('deleteJob', 'DELETE', '/jobs/:id', ENDPOINT_DESCRIPTIONS.deleteJob),
  endpoint(
    'enableJob',
    'PATCH',
    '/jobs/:id/enable',
    ENDPOINT_DESCRIPTIONS.enableJob,
  ),
  endpoint(
    'disableJob',
    'PATCH',
    '/jobs/:id/disable',
    ENDPOINT_DESCRIPTIONS.disableJob,
  ),
  endpoint(
    'updateScript',
    'PUT',
    '/jobs/:id/script',
    ENDPOINT_DESCRIPTIONS.updateScript,
  ),
  endpoint(
    'triggerJob',
    'POST',
    '/jobs/:id/run',
    ENDPOINT_DESCRIPTIONS.triggerJob,
  ),
  endpoint('jobRuns', 'GET', '/jobs/:id/runs', ENDPOINT_DESCRIPTIONS.jobRuns),
  endpoint(
    'config',
    'GET',
    '/config',
    'Query effective configuration (optional JSONPath)',
  ),
  endpoint(
    'configApply',
    'POST',
    '/config/apply',
    'Apply a config patch (validates, merges, writes, triggers reconciliation)',
  ),
  endpoint('listQueues', 'GET', '/queues', ENDPOINT_DESCRIPTIONS.listQueues),
  endpoint(
    'queueStatus',
    'GET',
    '/queues/:name/status',
    ENDPOINT_DESCRIPTIONS.queueStatus,
  ),
  endpoint(
    'queuePeek',
    'GET',
    '/queues/:name/peek',
    ENDPOINT_DESCRIPTIONS.queuePeek,
  ),
  endpoint(
    'listNamespaces',
    'GET',
    '/state',
    ENDPOINT_DESCRIPTIONS.listNamespaces,
  ),
  endpoint(
    'queryState',
    'GET',
    '/state/:namespace',
    ENDPOINT_DESCRIPTIONS.queryState,
  ),
  endpoint(
    'queryCollection',
    'GET',
    '/state/:namespace/:key',
    ENDPOINT_DESCRIPTIONS.queryCollection,
  ),
] as const satisfies readonly Descriptor[];

/** Union of all endpoint names. */
type Name = (typeof ENDPOINTS)[number]['name'];

/** Single entry from the list, narrowed by name. */
type EndpointOf<N extends Name> = Extract<
  (typeof ENDPOINTS)[number],
  { name: N }
>;

/**
 * HTTP methods used by the API.
 *
 * @deprecated Use `RUNNER_CATALOG` entries (`CatalogEntry['method']`).
 */
export type HttpMethod = Method;

/**
 * Descriptor for a single API endpoint.
 *
 * @deprecated Use `RUNNER_CATALOG` entries, which add schemas, auth and kind.
 */
export type EndpointDescriptor = Descriptor;

/**
 * Canonical endpoint catalog for the jeeves-runner API.
 *
 * Every entry describes a single HTTP endpoint exposed by the service.
 *
 * @deprecated Use `RUNNER_CATALOG` (same names, methods and paths, plus
 *   request and response schemas). Removed in a future breaking core release.
 */
export const RUNNER_ENDPOINTS = ENDPOINTS;

/**
 * Union of all endpoint names.
 *
 * @deprecated Use `RunnerEntryName`.
 */
export type EndpointName = Name;

/**
 * Single entry from the catalog, narrowed by name.
 *
 * @deprecated Use `RunnerEntry<N>` or `RUNNER_CATALOG.byName(name)`.
 */
export type Endpoint<N extends Name> = EndpointOf<N>;

/**
 * Look up an endpoint descriptor by name.
 *
 * @param name - The endpoint identifier.
 * @returns The matching descriptor.
 * @throws Error when no endpoint has that name.
 * @deprecated Use `RUNNER_CATALOG.byName(name)`.
 */
export function getEndpoint<N extends Name>(name: N): EndpointOf<N> {
  const ep = ENDPOINTS.find((e) => e.name === name);
  if (!ep) throw new Error(`Unknown endpoint: ${name}`);
  return ep as EndpointOf<N>;
}
