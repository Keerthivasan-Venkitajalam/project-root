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
      // The checks in src/page run inside the browser, where this cannot count. tests/checks.test.ts makes every one of them fire and stay silent.
      include: ['src/**'],
      exclude: ['src/page/**', 'src/main.ts', 'src/types.ts', 'src/stage/types.ts'],
      reporter: ['text-summary', 'lcov'],
      thresholds: { statements: 80, branches: 70, functions: 80, lines: 80 },
    },
  },
});
