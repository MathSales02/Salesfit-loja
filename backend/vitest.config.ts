import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  // Os arquivos usam o mesmo banco, então rodam um de cada vez.
  test: { include: ['tests/**/*.test.ts'], fileParallelism: false },
});
