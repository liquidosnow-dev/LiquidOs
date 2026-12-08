import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

const TS_SERVER_AND_UTILS = ['server.ts', 'src/server/**/*.ts', 'src/utils/**/*.ts', 'scripts/**/*.ts'];

export default [
  {
    ignores: [
      'dist/**/*',
      'node_modules/**/*',
      '.vitest-coverage/**/*',
      '.control-plane-state/**/*',
      'android/**/build/**/*',
      'artifacts/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
  {
    ...js.configs.recommended,
    files: TS_SERVER_AND_UTILS,
  },
  ...tseslint.configs.recommended.map((cfg) => ({
    ...cfg,
    files: TS_SERVER_AND_UTILS,
  })),
  {
    files: TS_SERVER_AND_UTILS,
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': 'off',
      'prefer-const': 'error',
    },
  },
  {
    ...js.configs.recommended,
    files: ['src/**/*.tsx'],
  },
  ...tseslint.configs.recommended.map((cfg) => ({
    ...cfg,
    files: ['src/**/*.tsx'],
  })),
  {
    files: ['src/**/*.tsx'],
    plugins: {
      'react-hooks': reactHooks,
    },
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-unused-vars': 'off',
    },
  },
];
