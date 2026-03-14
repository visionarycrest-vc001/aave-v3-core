// file: contracts/lib/aave-v3-core/.eslintrc.cjs
// description: Local lint compatibility overrides for vendored Aave V3 test suite
// reference: contracts/lib/aave-v3-core/test-suites, contracts/lib/aave-v3-core/helpers

module.exports = {
  overrides: [
    {
      files: ['**/*.ts'],
      rules: {
        '@typescript-eslint/no-require-imports': 'off',
        '@typescript-eslint/ban-ts-comment': 'off',
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-empty-object-type': 'off',
        '@typescript-eslint/no-wrapper-object-types': 'off',
        '@typescript-eslint/no-unused-expressions': 'off',
        '@typescript-eslint/no-duplicate-enum-values': 'off',
        'no-unexpected-multiline': 'off',
        'no-var': 'off',
        'prefer-const': 'off',
        'no-empty-pattern': 'off',
        'no-case-declarations': 'off',
        'no-restricted-imports': 'off',
      },
    },
  ],
};
