/**
 * The runner error table (DD#96): one status per code, and every code upper case with the `RUNNER_` prefix.
 */

import { describe, expect, it } from 'vitest';

import { RUNNER_ERROR_CODES, RUNNER_ERROR_STATUS } from './errors.js';

describe('RUNNER_ERROR_STATUS', () => {
  it('has exactly one entry per code, in the list order', () => {
    expect(Object.keys(RUNNER_ERROR_STATUS)).toEqual([...RUNNER_ERROR_CODES]);
  });

  it('names codes in upper case with the RUNNER_ prefix, without duplicates', () => {
    for (const code of RUNNER_ERROR_CODES)
      expect(code).toMatch(/^RUNNER_[A-Z_]+$/);
    expect(new Set(RUNNER_ERROR_CODES).size).toBe(RUNNER_ERROR_CODES.length);
  });
});
