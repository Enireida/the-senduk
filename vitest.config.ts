import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
const alias = { '@': resolve(import.meta.dirname, 'src'), 'server-only': resolve(import.meta.dirname, 'tests/empty.ts') };
export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: 'unit', include: ['src/**/*.test.ts'] } },
      { resolve: { alias }, test: { name: 'integration', include: ['tests/integration/**/*.test.ts'], globalSetup: './tests/integration/setup.ts', fileParallelism: false, hookTimeout: 60000 } }
    ]
  }
});
