import js from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import prettierConfig from 'eslint-config-prettier';
import globals from 'globals';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat();

export default [
  // Ignore patterns
  {
    ignores: [
      'node_modules/',
      'out/',
      'dist/',
      'dist-tauri/',
      'src-tauri/',
      '.vite/',
      'build/',
      'drizzle/',
      '**/*.min.js',
      'docs/.vitepress/dist/',
      'docs/.vitepress/cache/',
      '.agents/',
      'packages/',
    ],
  },

  // Base JavaScript config
  js.configs.recommended,

  // Drizzle ORM rules (using compat for old config format)
  ...compat.extends('plugin:drizzle/all'),

  // TypeScript files - Node.js environment (main process & scripts)
  {
    files: ['src/main/**/*.ts', 'scripts/**/*.ts', '*.config.ts', 'docs/**/*.ts'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
      globals: {
        ...globals.node,
        structuredClone: 'readonly',
        NodeJS: 'readonly',
        // Defined by vite.main.config.mjs
        __STEAMGRIDDB_API_KEY__: 'readonly',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      'no-console': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },

  // Preload script (Node.js environment)
  {
    files: ['src/preload.ts'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      'no-console': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },

  // JavaScript files (Node.js environment)
  {
    files: ['**/*.js', '**/*.cjs', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
        // Electron Forge Vite plugin constants
        MAIN_WINDOW_VITE_DEV_SERVER_URL: 'readonly',
        MAIN_WINDOW_VITE_NAME: 'readonly',
        MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: 'readonly',
      },
    },
    rules: {
      'no-console': 'off',
    },
  },

  // Prettier config (must be last)
  prettierConfig,
];
