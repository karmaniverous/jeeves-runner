/**
 * Shared test utilities for scheduler-related tests.
 *
 * @module
 */

import type { DatabaseSync } from 'node:sqlite';

import { pino } from 'pino';
import { vi } from 'vitest';

import type { Notifier } from '../notify/slack.js';
import type {
  ExecutionOptions,
  ExecutionResult,
} from '../scheduler/executor.js';
import { createScheduler } from '../scheduler/scheduler.js';
import { type RunnerConfig, runnerConfigSchema } from '../schemas/config.js';

/** Default successful execution result for mocking. */
export const DEFAULT_EXECUTION_RESULT: ExecutionResult = {
  status: 'ok',
  exitCode: 0,
  durationMs: 100,
  tokens: null,
  resultMeta: null,
  error: null,
  stdoutTail: 'output',
  stderrTail: '',
};

/** A silent logger whose calls can be checked. */
function createMockLogger() {
  const logger = pino({ level: 'silent' });
  vi.spyOn(logger, 'info');
  vi.spyOn(logger, 'warn');
  vi.spyOn(logger, 'error');
  return logger;
}

/** Create standard scheduler test mocks. */
export function createSchedulerMocks() {
  const executorMock = vi.fn((_opts: ExecutionOptions) =>
    Promise.resolve({ ...DEFAULT_EXECUTION_RESULT }),
  );

  const notifySuccessMock = vi.fn(() => Promise.resolve(undefined));
  const notifyFailureMock = vi.fn(() => Promise.resolve(undefined));
  const dispatchResultMock = vi.fn(() => Promise.resolve());

  const notifier: Notifier = {
    notifySuccess: notifySuccessMock,
    notifyFailure: notifyFailureMock,
    dispatchResult: dispatchResultMock,
  };

  const logger = createMockLogger();

  return {
    executorMock,
    notifier,
    logger,
    notifySuccessMock,
    notifyFailureMock,
    dispatchResultMock,
  };
}

/** Create a test RunnerConfig with reconciliation disabled. */
export function createTestConfig(
  overrides: Partial<RunnerConfig> = {},
): RunnerConfig {
  return {
    ...runnerConfigSchema.parse({}),
    reconcileIntervalMs: 0,
    ...overrides,
  };
}

/** Create a scheduler wired to test DB and mocks. */
export function createTestScheduler(
  db: DatabaseSync,
  mocks: ReturnType<typeof createSchedulerMocks>,
  configOverrides: Partial<RunnerConfig> = {},
) {
  return createScheduler({
    db,
    executor: mocks.executorMock,
    notifier: mocks.notifier,
    config: createTestConfig(configOverrides),
    logger: mocks.logger,
  });
}
