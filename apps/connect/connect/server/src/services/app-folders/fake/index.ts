import { Clock, Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  AppFolders,
  BuildFailed,
  FolderUnreadable,
} from '../contract/index.ts';
import type { BuildSaid, FolderList } from '../contract/index.ts';

const HOME = '/Users/ada';
const WITH = 'pnpm run build';

const HABITS = {
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'What you keep doing, day by day',
  buildsWith: WITH,
  output: 'dist',
};

const PLAIN = { _tag: 'Plain' } as const;

const FOLDERS: Record<string, Record<string, FolderKind>> = {
  [HOME]: {
    '.claude': PLAIN,
    '.claude-work': PLAIN,
    '.codex': PLAIN,
    '.config': PLAIN,
    Documents: PLAIN,
    'local-apps': PLAIN,
    Music: PLAIN,
  },
  [`${HOME}/Documents`]: {},
  [`${HOME}/Music`]: {},
  [`${HOME}/local-apps`]: {
    drafts: PLAIN,
    habits: { _tag: 'App', app: HABITS },
    recipes: { _tag: 'Unready', missing: 'Run pnpm install in it first' },
  },
  [`${HOME}/local-apps/drafts`]: {},
};

const State = Schema.Struct({
  code: Schema.Int,
  breaks: Schema.Boolean,
  held: Schema.Boolean,
  builds: Schema.Int,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const sha256 = (text: string) =>
  Effect.map(
    Effect.promise(() =>
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)),
    ),
    (bytes) =>
      Array.from(new Uint8Array(bytes), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join(''),
  );

const uiCode = (code: number) => `Habits ${code}, in the page`;

const line = (said: string): BuildSaid => ({ _tag: 'Line', line: said });

export const appFolders = Fake.make({
  name: 'appFolders',
  state: State,
  initial: { code: 1, breaks: false, held: false, builds: 0 },
  controls: {
    ChangeCode: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Changes the code in the folder of Habits.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          code: now.code + 1,
        })),
    ),
    BreakBuilds: change(
      { breaks: true },
      'Leaves a mistake in the code, so every build fails.',
    ),
    FixBuilds: change({ breaks: false }, 'Takes the mistake out of the code.'),
    HoldBuilds: change(
      { held: true },
      'Keeps every build going, until it lets them end.',
    ),
    LetBuildsEnd: change(
      { held: false },
      'Ends the builds held, and every later one at once.',
    ),
  },
  layer: (state) =>
    Layer.succeed(AppFolders)({
      list: (asked, { hidden }) => {
        const path = asked ?? HOME;
        const found = FOLDERS[path];
        return found === undefined
          ? Effect.fail(
              new FolderUnreadable({
                message: `${path} is not there any more.`,
              }),
            )
          : Effect.succeed({
              path,
              home: HOME,
              folders: Object.entries(found)
                .filter(([name]) => hidden || !name.startsWith('.'))
                .map(([name, kind]) => ({
                  name,
                  path: `${path}/${name}`,
                  kind,
                })),
            });
      },
      build: ({ folder }) => {
        const before: ReadonlyArray<BuildSaid> = [
          { _tag: 'Chosen', buildsWith: WITH },
          line('$ connect-app build'),
        ];
        const after = Effect.gen(function* () {
          yield* Fake.until(state, ({ held }) => !held);
          const { breaks, builds, code } = yield* SubscriptionRef.updateAndGet(
            state,
            (now) => ({ ...now, builds: now.builds + 1 }),
          );
          if (breaks)
            return yield* new BuildFailed({ message: `${WITH} failed (1)` });
          const at = yield* Clock.currentTimeMillis;
          const ui = uiCode(code);
          return {
            _tag: 'Built',
            serverSha256: yield* sha256(`${folder} ${builds} ${at}`),
            uiSha256: yield* sha256(ui),
            size: 1_800_000 + code * 12_000,
          } satisfies BuildSaid;
        });
        const mistake = Effect.map(SubscriptionRef.get(state), ({ breaks }) =>
          breaks ? [line('src/app-ui.tsx:12 Expected “}” but found “)”')] : [],
        );
        return Stream.fromIterable(before).pipe(
          Stream.concat(Stream.fromIterableEffect(mistake)),
          Stream.concat(Stream.fromEffect(after)),
        );
      },
      ui: () =>
        Effect.map(SubscriptionRef.get(state), ({ code }) => uiCode(code)),
    }),
});

type FolderKind = FolderList['folders'][number]['kind'];
