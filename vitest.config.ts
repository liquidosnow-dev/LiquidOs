import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    isolate: false,
    include: [
      'src/utils/**/*.test.ts',
      'src/engine/**/*.test.ts',
      'src/artifacts/**/*.test.ts',
      'src/signing/**/*.test.ts',
      'src/vault/**/*.test.ts',
      'src/server/**/*.test.ts',
      'src/hooks/**/*.test.ts',
      'src/services/revocationMonitor.test.ts',
      'firestore.rules.test.ts',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['json', 'json-summary'],
      reportsDirectory: './.vitest-coverage',
      include: [
        'src/utils/**/*.ts',
        'src/engine/**/*.ts',
        'src/adapters/**/*.ts',
        'src/artifacts/**/*.ts',
        'src/signing/**/*.ts',
        'src/vault/**/*.ts',
        'src/server/**/*.ts',
        'src/services/**/*.ts',
      ],
      exclude: ['src/**/*.test.ts'],
    },
  },
});
