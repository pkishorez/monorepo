import { defineConfig } from 'vite-plus';
import {
  plugins as monoversePlugins,
  rules as monoverseRules,
} from './devtools/monoverse/src/oxlint/index.ts';
import workspace from './monoverse.workspace.json' with { type: 'json' };

const noUseEffect = {
  name: 'react',
  importNames: ['useEffect'],
  message:
    'Derive during render, use an event handler, useSyncExternalStore, a Lifetime, or useMotionValueEvent. If an effect is truly needed, disable this line and say why.',
};

export default defineConfig({
  lint: {
    plugins: [...monoversePlugins],
    jsPlugins: [
      {
        name: 'monoverse',
        specifier: './devtools/monoverse/src/oxlint/index.ts',
      },
    ],
    options: { reportUnusedDisableDirectives: 'error' },
    rules: {
      ...monoverseRules,
      'monoverse/no-comments': [
        'error',
        { exempt: workspace.commentsNotCleanedYet },
      ],
    },
    ignorePatterns: ['.claude/worktrees/**', 'dist/**', ...workspace.ignore],
    overrides: [
      {
        // Examples a reader of the docs sees, comments included.
        files: [
          'apps/docs/src/client/views/*/articles/**/components/**',
          'apps/docs/src/client/views/*/articles/**/run/**',
          'apps/docs/src/client/views/kabuki/articles/demos/*/app/**',
          'apps/docs/src/client/views/kabuki/articles/routing/shop/**',
          'apps/docs/src/client/views/kabuki/demos/opening-an-app/app.tsx',
          'apps/docs/src/client/views/kabuki/demos/opening-an-app/story/**',
          'apps/docs/src/client/views/std-toolkit/articles/entities/board/**',
        ],
        rules: { 'monoverse/no-comments': 'off' },
      },
      {
        files: ['apps/slides/src/**'],
        rules: { 'monoverse/no-comments': ['error', { exempt: [] }] },
      },
      {
        // Kabuki apps keep state in Nodes and motion in the Frame. A
        // useEffect there needs a disable comment that says why.
        files: [
          'apps/docs/src/client/views/*/demos/**',
          'apps/docs/src/client/views/*/articles/**',
          'apps/kabuki-start/src/**',
          'packages/kabuki/src/**',
        ],
        rules: {
          'no-restricted-imports': ['error', { paths: [noUseEffect] }],
        },
      },
    ],
  },
  fmt: {
    printWidth: 80,
    tabWidth: 2,
    semi: true,
    singleQuote: true,
    ignorePatterns: [
      '.claude/worktrees/**',
      'dist/**',
      '*.gen.ts',
      '**/__tests__/fixtures/**',
      '**/test/fixtures/**',
      'platforms/web-platform/src/ui-deprecated/components/primitives/*.tsx',
      '**/package.json',
      'devtools/laymos/schema.json',
    ],
  },
  staged: {
    '*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}':
      'vp check --fix --no-error-on-unmatched-pattern',
    '*.{json,md,css,yml,yaml,html}':
      'vp fmt --write --no-error-on-unmatched-pattern',
  },
});
