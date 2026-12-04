import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';
import prettier from 'eslint-config-prettier';

/** Interdit à une couche d'importer les couches listées (alias `@/` ou chemin relatif). */
function layerRule(layer, forbidden) {
  return {
    files: [`src/${layer}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: layer === 'domain' ? ['vue', 'pinia'] : [],
          patterns: [
            {
              group: forbidden.flatMap((f) => [`@/${f}`, `@/${f}/*`, `**/${f}`, `**/${f}/*`]),
              message: `La couche ${layer} ne doit pas importer : ${forbidden.join(', ')}.`,
            },
          ],
        },
      ],
    },
  };
}

export default tseslint.config(
  {
    ignores: ['dist/', '_site/', '_gh_pages/', 'coverage/', 'test-results/', 'playwright-report/'],
  },
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'inline-type-imports', disallowTypeAnnotations: false },
      ],
      // HTML construit et échappé par le domaine (infobulles, hints, mentions).
      'vue/no-v-html': 'off',
      // Props optionnelles typées : `undefined` est la valeur par défaut voulue.
      'vue/require-default-prop': 'off',
    },
  },
  layerRule('domain', ['components', 'features', 'stores', 'composables', 'infra', 'accords']),
  layerRule('stores', ['components', 'features', 'composables']),
  layerRule('composables', ['components', 'features']),
  layerRule('infra', ['components', 'features', 'stores', 'composables']),
  {
    files: ['tests/**', 'e2e/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  prettier,
);
