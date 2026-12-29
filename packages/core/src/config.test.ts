import { describe, expect, it, vi } from 'vitest';

import { runnerConfigSchema } from './config.js';

describe('runnerConfigSchema', () => {
  it(
    'migrates full old config shape (gateway + log) in one pass',
    {
      meta: {
        harm: 'broken-upgrade',
        catches:
          'After an upgrade the old gateway and log settings are ignored and the defaults apply.',
      },
    },
    () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      const config = runnerConfigSchema.parse({
        gateway: { url: 'http://old-gateway:8080' },
        log: { level: 'warn', file: '/tmp/old.log' },
      });

      expect(config.gatewayUrl).toBe('http://old-gateway:8080');
      expect(config.gatewayApiKey).toBeUndefined();
      expect(config.logging.level).toBe('warn');
      expect(config.logging.file).toBe('/tmp/old.log');
      expect(warnSpy).toHaveBeenCalledTimes(2);

      warnSpy.mockRestore();
    },
  );
});
