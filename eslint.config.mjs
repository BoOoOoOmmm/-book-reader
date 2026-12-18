import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

const epubPdf = [
  '**/features/reader/epub/**',
  '**/features/reader/pdf/**',
  'packages/epub-engine/**',
];

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: [
      '**/node_modules/**',
      '**/foliate-js/**',
      '**/native/**',
      'apps/mobile/android/**',
      'apps/mobile/ios/**',
    ],
  },
  {
    files: [
      'apps/mobile/src/domain/**',
      'apps/mobile/src/core/**',
      'packages/theme-schema/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: epubPdf,
              message:
                'domain/core must not import engine implementations (SPEC §3): speak ReaderEngine and Locator only.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/mobile/src/shell/**', 'apps/mobile/src/design/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: epubPdf,
              message:
                'shell must not import engine implementations (SPEC §3): import createEngine from features/reader/core instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/epub-engine/webview/**'],
    languageOptions: {
      globals: {
        window: 'readonly',
        document: 'readonly',
        atob: 'readonly',
        Blob: 'readonly',
        URL: 'readonly',
        CustomEvent: 'readonly',
        setTimeout: 'readonly',
        NodeFilter: 'readonly',
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': 'warn',
    },
  },
);
