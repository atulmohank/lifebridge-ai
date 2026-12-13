import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', '.vercel'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.strict, sonarjs.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2023 },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh, 'jsx-a11y': jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.strict.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'max-len': [
        'error',
        { code: 100, ignoreUrls: true, ignoreStrings: true, ignoreTemplateLiterals: true },
      ],
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Object'][callee.property.name='assign']",
          message: 'Do not mutate shared objects; spread into a new object instead.',
        },
        {
          selector: "MemberExpression[object.name='localStorage']",
          message: 'No persistent crisis history: localStorage is not allowed.',
        },
      ],
      'no-console': ['error', { allow: ['error'] }],
    },
  },
  // Globals by where code runs: browser code, Node code, and tests (jsdom + Node).
  // shared/** runs in both, so it gets neither and must stick to the language itself.
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { globals: globals.browser } },
  {
    files: ['api/**/*.ts', 'server/**/*.ts', 'scripts/**/*.{ts,mjs}', '*.config.{ts,js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  // Size and complexity limits, enabled where the code already meets them. Screens, strings,
  // the session reducer (one switch over every action) and tests are measured, not enforced.
  {
    files: [
      'api/**/*.ts',
      'server/**/*.ts',
      'shared/**/*.ts',
      'src/components/**/*.tsx',
      'src/lib/**/*.ts',
    ],
    ignores: ['src/lib/session.ts'],
    rules: {
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 10],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'tests/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    rules: {
      'sonarjs/no-hardcoded-ip': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      'sonarjs/no-nested-functions': 'off',
    },
  },
  prettier,
);
