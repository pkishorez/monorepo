import { Effect } from 'effect';
import type { StoreService } from '../contract/index.ts';

export const LONG_SESSION = '01K00000000000000000000LONG';

const LONG_PROJECT = '01K00000000000000000000APP0';

const STARTED = Date.UTC(2026, 10, 1);

const ESC = '\u001b';

const PROMPTS = [
  'Why does the login form submit twice on a slow network?',
  'Add a test for the empty cart, then make it pass.',
  'Rename `fetchUser` to `readUser` everywhere it is used.',
  'Look into why the build is slow and tell me what you find.',
  'Clean up the settings page: one column on a phone.',
];

const REPLIES = [
  [
    '## What I found',
    '',
    'The button sends the form, and so does the **Enter** key handler, so a slow answer lets both through.',
    '',
    '- `LoginForm` now ignores a submit while one is on its way.',
    '- The button shows a spinner meanwhile.',
    '',
    '```ts',
    'if (sending) return;',
    'sending = true;',
    'await submit(form);',
    '```',
  ].join('\n'),
  [
    'Done. The new test covers an empty cart and failed at first: the total read `NaN`.',
    '',
    '1. `total()` now starts from `0`.',
    '2. The test passes, with the 41 others.',
  ].join('\n'),
  'Renamed in 7 files. Nothing else called it by a string, so no other change was needed.',
  [
    'Most of the time goes to type-checking the generated client twice.',
    '',
    '| Step | Before | After |',
    '| --- | --- | --- |',
    '| types | 41 s | 18 s |',
    '| bundle | 12 s | 12 s |',
  ].join('\n'),
  'The page is one column under 640px now, and its fields are 16px so the phone does not zoom.',
];

const FILE = [
  "import { submit } from './api';",
  '',
  'export function LoginForm() {',
  '  let sending = false;',
  '  return <form onSubmit={send} />;',
  '}',
].join('\n');

const TEST_OUTPUT = Array.from(
  { length: 160 },
  (_, line) =>
    `${ESC}[32m✓${ESC}[39m src/cart/cart.test.ts ${ESC}[2m>${ESC}[22m case ${line + 1} ${ESC}[2m(${line % 7} ms)${ESC}[22m`,
)
  .concat([
    '',
    `${ESC}[1m Test Files ${ESC}[22m ${ESC}[1m${ESC}[32m12 passed${ESC}[39m${ESC}[22m`,
  ])
  .join('\n');

const SCREENSHOT =
  'iVBORw0KGgoAAAANSUhEUgAAAGAAAAA8CAIAAAAWtijjAAAAdUlEQVR42u3QMREAIAwAsQpDE4qZu+CAqQ7YOsDl7xUkMrcvBwJAgAABAgQIECADAtQANOZq+nwRIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAD1SAU/oDdj3qGJEAAAAAElFTkSuQmCC';

type Row = {
  readonly writer: 'claude' | 'code';
  readonly record: unknown;
};

const said = (
  content: ReadonlyArray<unknown>,
  agent: string | null = null,
) => ({
  _tag: 'Record',
  record: {
    type: 'assistant',
    parent_tool_use_id: agent,
    message: { role: 'assistant', content },
  },
});

const answered = (
  call: string,
  content: unknown,
  agent: string | null = null,
  error = false,
) => ({
  _tag: 'Record',
  record: {
    type: 'user',
    parent_tool_use_id: agent,
    message: {
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: call, content, is_error: error },
      ],
    },
  },
});

const use = (id: string, name: string, input: unknown) => ({
  type: 'tool_use',
  id,
  name,
  input,
});

const ended = (turn: number) => {
  const failed = turn % 97 === 13;
  const used = 20_000 + ((turn * 1_337) % 150_000);
  return {
    _tag: 'Ended',
    status: failed ? 'failed' : 'completed',
    at: `turn-${turn}`,
    ...(failed
      ? { error: 'API Error: 529 Overloaded. The model is busy; try again.' }
      : {}),
    result: {
      type: 'result',
      subtype: 'success',
      is_error: failed,
      result: '',
      total_cost_usd: 0.02,
      usage: {
        input_tokens: 1200,
        output_tokens: 400,
        iterations: [{ input_tokens: used, output_tokens: 400 }],
      },
      modelUsage: { 'claude-opus': { contextWindow: 200_000 } },
    },
  };
};

const workOf = (turn: number): ReadonlyArray<Row> => {
  const call = (n: number) => `toolu_${turn}_${n}`;
  const claude = (record: unknown): Row => ({ writer: 'claude', record });
  switch (turn % 5) {
    case 0:
      return [
        claude(
          said([
            use(call(1), 'Read', {
              file_path: '/fake/home/code/app/src/login.tsx',
            }),
            use(call(2), 'Grep', { pattern: 'onSubmit', path: 'src' }),
          ]),
        ),
        claude(answered(call(1), FILE)),
        claude(
          answered(
            call(2),
            'src/login.tsx:5\nsrc/signup.tsx:12\nsrc/cart.tsx:40',
          ),
        ),
      ];
    case 1:
      return [
        claude(
          said([
            use(call(1), 'Edit', {
              file_path: '/fake/home/code/app/src/cart/total.ts',
              old_string:
                'let sum;\nfor (const item of items) sum += item.price;',
              new_string:
                'let sum = 0;\nfor (const item of items) sum += item.price;\nreturn sum;',
            }),
          ]),
        ),
        claude(answered(call(1), 'The file was edited.')),
      ];
    case 2:
      return [
        claude(
          said([
            use(call(1), 'Bash', {
              command: 'pnpm vitest run src/cart',
              description: 'Run the cart tests',
            }),
          ]),
        ),
        claude(answered(call(1), TEST_OUTPUT)),
        ...(turn % 50 === 7
          ? [
              claude(
                said([
                  use(call(2), 'mcp__browser__screenshot', {
                    url: '/settings',
                  }),
                ]),
              ),
              claude(
                answered(call(2), [
                  {
                    type: 'image',
                    source: {
                      type: 'base64',
                      media_type: 'image/png',
                      data: SCREENSHOT,
                    },
                  },
                ]),
              ),
            ]
          : []),
      ];
    case 3:
      return [
        claude(
          said([
            use(call(1), 'Task', {
              description: 'Find every caller of fetchUser',
              prompt: 'List every file that calls fetchUser, with the line.',
              subagent_type: 'Explore',
            }),
          ]),
        ),
        claude(
          said(
            [
              { type: 'text', text: 'Searching the source for callers.' },
              use(call(2), 'Grep', { pattern: 'fetchUser', path: 'src' }),
            ],
            call(1),
          ),
        ),
        claude(answered(call(2), 'src/user.ts:3\nsrc/profile.tsx:9', call(1))),
        claude(
          answered(call(1), [
            {
              type: 'text',
              text: 'Two callers: src/user.ts and src/profile.tsx.',
            },
          ]),
        ),
      ];
    default:
      return [
        claude(
          said([
            use(call(1), 'WebFetch', {
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/@media',
              prompt: 'How do I match a phone?',
            }),
            use(call(2), 'TodoWrite', {
              todos: [
                { content: 'One column under 640px', status: 'completed' },
                { content: 'Fields at 16px', status: 'in_progress' },
                { content: 'Check on a phone', status: 'pending' },
              ],
            }),
          ]),
        ),
        claude(answered(call(1), 'Use a width query: (max-width: 640px).')),
        claude(answered(call(2), 'Todos updated.')),
      ];
  }
};

const turnOf = (turn: number): ReadonlyArray<Row> => [
  {
    writer: 'code',
    record: {
      type: 'prompt',
      text: `${PROMPTS[turn % PROMPTS.length]} (${turn + 1})`,
      images: [],
    },
  },
  ...(turn % 3 === 0
    ? [
        {
          writer: 'claude' as const,
          record: said([
            {
              type: 'thinking',
              thinking:
                'The handler runs on submit and on Enter. Check whether both reach the network.',
            },
          ]),
        },
      ]
    : []),
  ...workOf(turn),
  {
    writer: 'claude',
    record: said([{ type: 'text', text: REPLIES[turn % REPLIES.length] }]),
  },
  { writer: 'claude', record: ended(turn) },
  ...(turn % 40 === 21
    ? [
        {
          writer: 'code' as const,
          record: {
            type: 'aside',
            question: 'What does the 529 mean?',
            answer:
              'The model was overloaded for a moment; the turn can simply run again.',
          },
        },
      ]
    : []),
];

export const seedLongSession = (store: StoreService, turns: number) =>
  Effect.gen(function* () {
    if ((yield* store.sessions.get(LONG_SESSION)) !== null) return;
    const rows = Array.from({ length: turns }, (_, turn) =>
      turnOf(turn),
    ).flat();
    yield* store.records.appendAll(
      LONG_SESSION,
      rows.map((row, at) => ({ ...row, at: STARTED + at * 1000 })),
    );
    if ((yield* store.projects.get(LONG_PROJECT)) === null)
      yield* store.projects.insert({
        id: LONG_PROJECT,
        path: '/fake/home/code/app',
        name: 'app',
        createdAt: STARTED,
      });
    yield* store.sessions.insert({
      id: LONG_SESSION,
      project: LONG_PROJECT,
      folder: '/fake/home/code/app',
      branch: 'main',
      harness: 'claude',
      native: 'long-native',
      model: 'default',
      effort: null,
      permission: 'auto',
      title: `A long Session, ${turns} turns`,
      state: 'idle',
      needsYou: false,
      forkedFrom: null,
      settledAt: null,
      createdAt: STARTED,
      activeAt: STARTED + rows.length * 1000,
    });
  });
