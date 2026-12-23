/**
 * Shared parts of the runner catalog entries: the `route` helper giving an entry its name, method, path, description (from `ENDPOINT_DESCRIPTIONS`), auth (`none`: the runner has no auth) and kind, and the params, query and response parts several entries share. Pure.
 *
 * @module catalog/route
 */

import { z } from 'zod';

import { ENDPOINT_DESCRIPTIONS } from '../descriptions.js';
import { okResponseSchema } from './rows.js';

/** The runner's endpoint names (other than the three standard ones). */
export type RunnerRouteName = keyof typeof ENDPOINT_DESCRIPTIONS;

/**
 * Name, method, path, description, auth and kind of a runner entry.
 *
 * @param name - Entry name (also the SDK method and OpenAPI `operationId`).
 * @param method - HTTP method.
 * @param path - Route path.
 * @param kind - What the endpoint does to service state.
 * @returns The entry's identity fields.
 */
export function route<
  const N extends RunnerRouteName,
  const M extends 'DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT',
  const P extends string,
  const K extends 'read' | 'write' | 'destructive',
>(name: N, method: M, path: P, kind: K) {
  return {
    /** The operation's one name: also its SDK method and OpenAPI `operationId`. */
    name,
    /** HTTP method; several entries share a path. */
    method,
    /** Route path from the service root; each `:name` in it is a field of `params`. */
    path,
    /** What the endpoint does, as OpenAPI, the SDK and the plugin's tools say it. */
    description: ENDPOINT_DESCRIPTIONS[name],
    /** No credential is asked for: the runner has no authentication. */
    auth: 'none',
    /** What it does to service state: `read` changes nothing, `write` changes something, `destructive` loses data for good. The plugin's tools tell the agent about `read` and `destructive`. */
    kind,
  } as const;
}

/** `:id` of a job route. */
const jobIdParamsSchema = z.object({
  /** The job ID. */
  id: z.string().describe('The job ID.'),
});

/** The part shared by every `/jobs/:id` entry. */
export const forJob = {
  /** The job to act on. */
  params: jobIdParamsSchema,
} as const;

/** The part shared by every entry that answers only that it worked. */
export const answersOk = {
  /** Only says that the change was made; the changed row is not sent back. */
  response: okResponseSchema,
} as const;

/**
 * An optional positive integer `limit` query field. Positive, so an empty
 * `limit=` (coerced to 0) is refused with the uniform 400 rather than read as
 * "no rows" (it was a 500 before; DD#87 item a).
 *
 * @param description - Field description (names the default).
 * @returns The schema.
 */
export const limitQuery = (description: string) =>
  z.coerce.number().int().positive().optional().describe(description);

/** An optional JSONPath `path` query field. */
export const pathQuery = () =>
  z
    .string()
    .optional()
    .describe('Optional JSONPath expression to filter results.');
