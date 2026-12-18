import { defineConfig } from 'vite-plus';
import {
  plugins as monoversePlugins,
  rules as monoverseRules,
} from './devtools/monoverse/src/files/oxlint/index.ts';

const noUseEffect = {
  name: 'react',
  importNames: ['useEffect'],
  message:
    'Derive during render, use an event handler, useSyncExternalStore, a Lifetime, or useMotionValueEvent. If an effect is truly needed, disable this line and say why.',
};

const noTestSignIn = {
  name: '@kestack/auth-toolkit/worker/testing',
  message:
    'Test sign-in runs only on a developer machine: nothing deployed ever imports it.',
};

const draws = [
  'react',
  'react-dom',
  'preact',
  'preact-render-to-string',
  'lit-html',
  'snabbdom',
];

const banned = (
  files: ReadonlyArray<string>,
  names: ReadonlyArray<string>,
  message: string,
) => ({
  files: [...files],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [noTestSignIn, ...names.map((name) => ({ name, message }))],
        patterns: names.includes('lit-html')
          ? [{ group: ['@lit-labs/*'], message }]
          : [],
      },
    ] as const,
  },
});

const pureLogic = banned(
  [
    'apps/slides/src/**/logic/**',
    'devtools/devtools/src/**/logic/**',
    'devtools/kabuki/src/**/logic/**',
  ],
  ['react'],
  'logic/ is pure and imports no React; components go in view/.',
);

const kabukiOutsideReact = banned(
  ['devtools/kabuki/src/server/**', 'devtools/kabuki/src/services/**'],
  ['react'],
  "A Kabuki Session's calls and the DevTools Server's routes run outside React, on a server too; only a View draws.",
);

const kabukiDrawsNothing = banned(
  [
    'foundation/kabuki/src/core/**',
    'foundation/kabuki/src/fake/**',
    'foundation/kabuki/src/shared/**',
    'foundation/kabuki/src/renderers/hooks/**',
    'foundation/kabuki/src/renderers/direct/**',
  ],
  draws,
  "Only a renderer's own folder draws, so an app carries only the renderer it imports.",
);

const connectDoors = [
  'cloud-contract/hub',
  'cloud-contract/launcher',
  'cloud-contract/server',
  'hub-contract/host',
  'launcher-contract/server',
  'release',
  'server-contract/api',
  'server-contract/host',
];

const connectParts = {
  'cloud/worker': [
    'cloud-contract/hub',
    'cloud-contract/launcher',
    'cloud-contract/server',
    'release',
  ],
  launcher: ['cloud-contract/launcher', 'launcher-contract/server'],
  server: [
    'cloud-contract/server',
    'launcher-contract/server',
    'server-contract/api',
    'server-contract/host',
  ],
  hub: ['cloud-contract/hub', 'server-contract/api', 'hub-contract/host'],
  'apps/*/server': ['server-contract/host'],
  'apps/*/ui': ['hub-contract/host'],
  '*/contract': [],
};

const connectOverrides = Object.entries(connectParts).map(
  ([folder, allowed]: [string, ReadonlyArray<string>]) => ({
    files: [`apps/connect-v2/${folder}/**`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            noTestSignIn,
            ...connectDoors
              .filter((door) => !allowed.includes(door))
              .map((door) => ({
                name: `@kestack/connect-v2-${door}`,
                message:
                  'A part imports its own code and the contracts it depends on, nothing else of Connect. See apps/connect-v2/AGENTS.md.',
              })),
          ],
        },
      ] as const,
    },
  }),
);

export default defineConfig({
  lint: {
    plugins: [...monoversePlugins],
    jsPlugins: [
      {
        name: 'monoverse',
        specifier: './devtools/monoverse/src/files/oxlint/index.ts',
      },
    ],
    options: { reportUnusedDisableDirectives: 'error' },
    rules: {
      ...monoverseRules,
      'no-restricted-imports': ['error', { paths: [noTestSignIn] }],
    },
    ignorePatterns: [
      '.claude/worktrees/**',
      'dist/**',
      'apps/connect/**',
      '**/*.gen.ts',
      '**/__tests__/fixtures',
      '**/test/fixtures',
      '**/tests/fixtures',
    ],
    overrides: [
      {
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
        files: [
          'apps/docs/src/client/views/*/demos/**',
          'apps/docs/src/client/views/*/articles/**',
          'foundation/kabuki/src/**',
        ],
        rules: {
          'no-restricted-imports': [
            'error',
            { paths: [noUseEffect, noTestSignIn] },
          ],
        },
      },
      {
        files: ['**/src/**/contract/**'],
        rules: { 'monoverse/contract-values': 'error' },
      },
      {
        files: [
          'apps/slides/src/**',
          'devtools/devtools/src/**',
          'devtools/kabuki/src/**',
        ],
        rules: { 'monoverse/contract-values': 'off' },
      },
      {
        files: [
          'apps/slides/src/**/{services,capabilities}/*/contract/**',
          'devtools/devtools/src/**/{services,capabilities}/*/contract/**',
          'devtools/kabuki/src/**/{services,capabilities}/*/contract/**',
        ],
        rules: { 'monoverse/contract-values': 'error' },
      },
      pureLogic,
      kabukiOutsideReact,
      kabukiDrawsNothing,
      ...connectOverrides,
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
      'apps/connect/**',
      '*.gen.ts',
      '**/__tests__/fixtures/**',
      '**/test/fixtures/**',
      '**/package.json',
    ],
  },
  staged: {
    '*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}':
      'vp check --fix --no-error-on-unmatched-pattern',
    '*.{json,md,css,yml,yaml,html}':
      'vp fmt --write --no-error-on-unmatched-pattern',
  },
});
