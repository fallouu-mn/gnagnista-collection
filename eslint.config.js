import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Interdit d'importer un dossier voisin : chaque session reste chez elle. */
const interdit = (motifs, message) => ({ 'no-restricted-imports': ['error', { patterns: [{ group: motifs, message }] }] });

export default tseslint.config(
  { ignores: ['**/node_modules/', '**/dist/', '**/generated/', 'docs/', 'test-results/', 'playwright-report/', 'captures/', '.claude/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: { process: 'readonly', console: 'readonly', URL: 'readonly' } } },
  { files: ['apps/web/public/*.js'], languageOptions: { globals: Object.fromEntries(['window', 'document', 'location', 'URLSearchParams', 'history', 'performance', 'sessionStorage', 'matchMedia', 'Image', 'setTimeout', 'addEventListener'].map((g) => [g, 'readonly'])) } },
  { files: ['apps/web/src/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
  { files: ['apps/web/src/shop/**'], rules: interdit(['**/admin', '**/admin/**', '**/donnees/admin*', '**/donnees/admin/**'], 'La boutique ne charge jamais le code de l’admin.') },
  { files: ['apps/web/src/admin/**'], rules: interdit(['**/shop', '**/shop/**'], 'L’admin ne dépend pas de la boutique : partage par src/ui ou src/donnees.') },
  { files: ['apps/web/src/ui/**'], rules: interdit(['**/shop/**', '**/admin/**', '**/donnees/**'], 'Un composant commun ne connaît ni les pages ni les données.') },
);
