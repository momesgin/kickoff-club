// @ts-check
import eslint from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { importX } from 'eslint-plugin-import-x';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * One ESLint config for the whole monorepo. Packages add framework rules
 * (React, Next.js, a11y) in their own blocks below as they arrive.
 */
export default defineConfig(
  globalIgnores([
    '**/node_modules/',
    '**/dist/',
    '**/.next/',
    '**/.turbo/',
    '**/coverage/',
    '**/storybook-static/',
  ]),

  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  importX.flatConfigs.recommended,
  importX.flatConfigs.typescript,

  {
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      // Resolve imports the way TypeScript does, including workspace packages.
      'import-x/resolver-next': [createTypeScriptImportResolver({ alwaysTryTypes: true })],
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling', 'index'], 'type'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      // TypeScript already checks these, so the import-x versions only cost time.
      // https://typescript-eslint.io/troubleshooting/typed-linting/performance#eslint-plugin-import
      'import-x/named': 'off',
      'import-x/namespace': 'off',
      'import-x/default': 'off',
      'import-x/no-named-as-default-member': 'off',
      'import-x/no-default-export': 'error',
      'import-x/no-cycle': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
    },
  },

  {
    // Outside services are wrapped by our own interfaces. Their SDKs may only be
    // imported inside an adapters/ folder, so switching provider touches one file.
    files: ['**/*.{ts,tsx}'],
    ignores: ['**/adapters/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@neondatabase/*',
                'pg',
                '@electric-sql/pglite',
                'drizzle-orm/node-postgres',
                'drizzle-orm/node-postgres/*',
                'drizzle-orm/pglite',
                'drizzle-orm/pglite/*',
                'resend',
                '@anthropic-ai/*',
                'tlock-js',
                'better-auth',
                'better-auth/*',
              ],
              message: 'Import the interface from an adapters/ folder instead of the vendor SDK.',
            },
          ],
        },
      ],
    },
  },

  {
    // Tool config files are expected to use default exports.
    files: ['**/*.config.{js,ts,mjs}', 'packages/config/vitest.ts'],
    rules: { 'import-x/no-default-export': 'off' },
  },

  // Must stay last: turns off every rule that would fight Prettier's formatting.
  prettier,
);
