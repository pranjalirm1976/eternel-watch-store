// Lint rules for the API and the shared package.
// apps/web has its own eslint.config.mjs (Next.js rules); ESLint uses the nearest config file.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', 'apps/web/**', 'apps/api/src/generated/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'error', // use the pino logger instead
    },
  },
  {
    // Security rule: never build SQL strings by hand. Prisma's tagged $queryRaw`...` is safe;
    // the *Unsafe variants accept raw strings and allow SQL injection.
    files: ['apps/api/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { property: '$queryRawUnsafe', message: 'Use tagged $queryRaw`...` (parameterized).' },
        { property: '$executeRawUnsafe', message: 'Use tagged $executeRaw`...` (parameterized).' },
      ],
    },
  },
);
