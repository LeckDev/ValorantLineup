import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const nodeGlobals = Object.fromEntries(
  ['process', 'console', 'Buffer', 'URL', 'setTimeout', 'clearTimeout'].map((name) => [name, 'readonly']),
);

export default tseslint.config(
  { ignores: ['dist', 'out', 'out-test', 'test-results', 'node_modules'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommended],
    rules: {
      // Requêtes sur des éléments écrits dans nos propres pages
      '@typescript-eslint/no-non-null-assertion': 'off',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'prefer-const': 'error',
    },
  },
  { files: ['scripts/**', '*.mjs'], languageOptions: { globals: nodeGlobals } },
  // Les tests exécutent du code dans la page : ses variables ne sont pas connues d'ESLint
  { files: ['test/**/*.mjs'], languageOptions: { globals: nodeGlobals }, rules: { 'no-undef': 'off' } },
);
