import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';
const config = [
  { ignores: ['.next/**', '.local/**', 'node_modules/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**'] }, ...next, ...ts,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] } },
  { files: ['src/modules/*/domain/**'], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['**/application/**', '**/infrastructure/**', '**/ui/**', 'next', 'next/*', 'react', 'drizzle-orm*', '@/shared/db/*'], message: 'Domain code stays pure.' }] }] } },
  { files: ['src/modules/*/application/**'], ignores: ['**/*.test.ts'], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['**/infrastructure/**', '**/ui/**', 'next', 'next/*', 'react'], message: 'Application code depends on ports, not adapters.' }] }] } }
];
export default config;
