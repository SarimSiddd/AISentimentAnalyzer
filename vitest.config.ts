import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
    },
    // mongodb-memory-server downloads a mongod binary on first run.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
