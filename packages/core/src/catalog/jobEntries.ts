/**
 * The runner catalog's job entries (spec 4B.2 entries 4-13), in catalog order: list, create, detail, update, delete, enable, disable, script update, trigger and run history. Bodies reuse the existing job schemas; responses are the rows the routes send (DD#88). Pure.
 *
 * @module catalog/jobEntries
 */

import { z } from 'zod';

import {
  createJobSchema,
  updateJobSchema,
  updateScriptSchema,
} from '../schemas.js';
import { answersOk, forJob, limitQuery, route } from './route.js';
import {
  executionResultSchema,
  jobListRowSchema,
  jobRowSchema,
  okResponseSchema,
  runRowSchema,
} from './rows.js';

/** The job entries. */
export const JOB_ENTRIES = [
  {
    ...route('listJobs', 'GET', '/jobs', 'read'),
    /** Every job, disabled ones included. */
    response: z.object({
      /** One row per job, each with the status and start of its latest run. */
      jobs: z.array(jobListRowSchema),
    }),
  },
  {
    ...route('createJob', 'POST', '/jobs', 'write'),
    /** The new job. The caller chooses its id; one already in use is refused with a 409. */
    body: createJobSchema,
    /** Confirms the job was stored; sent with status 201. */
    response: okResponseSchema.extend({
      /** The id from the request. */
      id: z.string(),
    }),
  },
  {
    ...route('jobDetail', 'GET', '/jobs/:id', 'read'),
    ...forJob,
    /** The job alone; its runs come from `jobRuns`. */
    response: z.object({
      /** The stored row. An unknown id is a 404, never an empty job. */
      job: jobRowSchema,
    }),
  },
  {
    ...route('updateJob', 'PATCH', '/jobs/:id', 'write'),
    ...forJob,
    /** The fields to change; a field left out keeps its value. */
    body: updateJobSchema,
    ...answersOk,
  },
  {
    ...route('deleteJob', 'DELETE', '/jobs/:id', 'destructive'),
    ...forJob,
    ...answersOk,
  },
  {
    ...route('enableJob', 'PATCH', '/jobs/:id/enable', 'write'),
    ...forJob,
    ...answersOk,
  },
  {
    ...route('disableJob', 'PATCH', '/jobs/:id/disable', 'write'),
    ...forJob,
    ...answersOk,
  },
  {
    ...route('updateScript', 'PUT', '/jobs/:id/script', 'write'),
    ...forJob,
    /** The new script; `source_type` left out keeps the job's current one. */
    body: updateScriptSchema,
    ...answersOk,
  },
  {
    ...route('triggerJob', 'POST', '/jobs/:id/run', 'write'),
    ...forJob,
    /** Sent only once the run has finished, so the request lasts as long as the job. */
    response: z.object({
      /** How the run ended. A run that ends in `error` or `timeout` is still a 200, so read `status`. Only an error inside the runner, such as no Gateway being configured for a session job, is a 500. */
      result: executionResultSchema,
    }),
  },
  {
    ...route('jobRuns', 'GET', '/jobs/:id/runs', 'read'),
    ...forJob,
    /** How much of the history to return. */
    query: z.object({
      /** Maximum runs to return (default 50). */
      limit: limitQuery('Maximum number of runs to return (default 50).'),
    }),
    /** The job's run history. */
    response: z.object({
      /** Newest first. Empty for a job that has never run, and for an unknown id. */
      runs: z.array(runRowSchema),
    }),
  },
] as const;
