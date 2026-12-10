import { Effect, Layer, Queue, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Sources, type Focus, type SourceInfo } from '../contract/index.ts';

const FakeWindow = Schema.Struct({
  id: Schema.String,
  app: Schema.String,
  title: Schema.String,
  hue: Schema.Number,
});

const ComputerState = Schema.Struct({
  windows: Schema.Array(FakeWindow),
  focused: Schema.NullOr(Schema.String),
  permission: Schema.Literals(['granted', 'denied', 'unknown']),
});

type ComputerState = typeof ComputerState.Type;

const SEED: ComputerState['windows'] = [
  {
    id: 'fake:chrome',
    app: 'Google Chrome',
    title: 'Acme — Dashboard',
    hue: 210,
  },
  {
    id: 'fake:code',
    app: 'Visual Studio Code',
    title: 'deck.ts — talk',
    hue: 265,
  },
  { id: 'fake:terminal', app: 'Terminal', title: 'pnpm dev', hue: 140 },
  { id: 'fake:figma', app: 'Figma', title: 'Onboarding flow', hue: 15 },
];

const thumbnailOf = (window: ComputerState['windows'][number]) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='200'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${window.hue} 70% 45%)'/><stop offset='1' stop-color='hsl(${window.hue + 40} 70% 20%)'/></linearGradient></defs><rect width='320' height='200' fill='url(#g)'/><rect y='0' width='320' height='22' fill='rgba(0,0,0,0.35)'/><circle cx='14' cy='11' r='4' fill='#ff5f57'/><circle cx='28' cy='11' r='4' fill='#febc2e'/><circle cx='42' cy='11' r='4' fill='#28c840'/><text x='20' y='120' font-family='system-ui' font-size='22' fill='white'>${window.app}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const set =
  (change: (was: ComputerState) => ComputerState) =>
  (state: SubscriptionRef.SubscriptionRef<ComputerState>) =>
    SubscriptionRef.update(state, change);

const browserFocus = Stream.callback<Focus>((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const focused = () => {
        if (location.pathname.startsWith('/stage'))
          Queue.offerUnsafe(queue, { _tag: 'Stage' });
      };
      window.addEventListener('focus', focused);
      return focused;
    }),
    (focused) =>
      Effect.sync(() => window.removeEventListener('focus', focused)),
  ),
);

export const computer = Fake.make({
  name: 'computer',
  state: ComputerState,
  initial: { windows: SEED, focused: null, permission: 'granted' },
  controls: {
    FocusWindow: Fake.control(
      ComputerState,
      Schema.Struct({ id: Schema.String }),
      ({ id }, state) =>
        Effect.gen(function* () {
          const { windows } = yield* SubscriptionRef.get(state);
          if (id !== 'stage' && !windows.some((window) => window.id === id))
            return yield* Effect.fail(`No window ${id} is open.`);
          yield* set((was) => ({ ...was, focused: id }))(state);
        }),
    ),
    OpenWindow: Fake.control(
      ComputerState,
      Schema.Struct({ app: Schema.String, title: Schema.String }),
      ({ app, title }, state) =>
        set((was) => ({
          ...was,
          windows: [
            ...was.windows,
            {
              id: `fake:${app.toLowerCase().replace(/\W+/g, '-')}-${was.windows.length}`,
              app,
              title,
              hue: (was.windows.length * 67) % 360,
            },
          ],
        }))(state),
    ),
    CloseWindow: Fake.control(
      ComputerState,
      Schema.Struct({ id: Schema.String }),
      ({ id }, state) =>
        set((was) => ({
          ...was,
          windows: was.windows.filter((window) => window.id !== id),
          focused: was.focused === id ? null : was.focused,
        }))(state),
    ),
    DenyScreenRecording: Fake.control(
      ComputerState,
      Schema.Struct({}),
      (_, state) => set((was) => ({ ...was, permission: 'denied' }))(state),
    ),
    AllowScreenRecording: Fake.control(
      ComputerState,
      Schema.Struct({}),
      (_, state) => set((was) => ({ ...was, permission: 'granted' }))(state),
    ),
  },
  layer: (state) =>
    Layer.succeed(Sources)({
      list: SubscriptionRef.get(state).pipe(
        Effect.map(({ windows, permission }): ReadonlyArray<SourceInfo> =>
          permission !== 'granted'
            ? []
            : windows.map((window) => ({
                id: window.id,
                kind: 'window' as const,
                app: window.app,
                title: window.title,
                thumbnail: thumbnailOf(window),
                icon: null,
              })),
        ),
      ),
      permission: SubscriptionRef.get(state).pipe(
        Effect.map(({ permission }) => permission),
      ),
      openSettings: set((was) => ({ ...was, permission: 'granted' }))(state),
      focus: Stream.merge(
        SubscriptionRef.changes(state).pipe(
          Stream.map(({ focused, windows }): Focus | null => {
            if (focused === null) return null;
            if (focused === 'stage') return { _tag: 'Stage' };
            const window = windows.find((each) => each.id === focused);
            return window
              ? {
                  _tag: 'Window',
                  id: window.id,
                  app: window.app,
                  title: window.title,
                }
              : { _tag: 'Elsewhere' };
          }),
          Stream.filter((focus): focus is Focus => focus !== null),
          Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        ),
        browserFocus,
      ),
    }),
});
