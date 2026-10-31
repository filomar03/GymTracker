// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['__tests__/**', 'test/**', 'jest.config.js'],
    rules: {
      // jest.mock factories and jest.isolateModules need require().
      '@typescript-eslint/no-require-imports': 'off',
    },
    languageOptions: {
      globals: {
        afterAll: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        beforeEach: 'readonly',
        describe: 'readonly',
        expect: 'readonly',
        it: 'readonly',
        jest: 'readonly',
        require: 'readonly',
        module: 'writable',
        process: 'readonly',
        test: 'readonly',
        __dirname: 'readonly',
      },
    },
  },
]);
