import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    maxWorkers: 2,
    maxConcurrency: 4,
    coverage: {
      provider: 'v8',
      // What runs inside the browser cannot be counted here. tests/checks.test.ts makes every check in src/page fire and stay silent, tests/site.test.ts uses the rest.
      include: ['src/**'],
      exclude: ['src/page/**', 'src/report/entry.ts', 'src/report/wire.ts', 'src/main.ts', 'src/types.ts', 'src/stage/types.ts'],
      reporter: ['text-summary', 'lcov'],
      thresholds: { statements: 80, branches: 70, functions: 80, lines: 80 },
    },
  },
});
