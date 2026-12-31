import { Clock, Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { FoundFolder as FoundFolderSchema } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import { BuildFailed, LocalApps, NotMade } from '../contract/index.ts';
import type { AppAbout, BuildSaid, FoundFolder } from '../contract/index.ts';

const WITH = 'pnpm run build';

const SOURCES = '/Users/ada/.local/share/kestack/connect/sources';

const NO_SDK = 'The Connect SDK is not on this Computer yet';

const State = Schema.Struct({
  made: Schema.Array(FoundFolderSchema),
  hasSdk: Schema.Boolean,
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

const appIn = (app: AppAbout): FoundFolder => ({
  name: app.id,
  path: `${SOURCES}/${app.id}`,
  kind: {
    _tag: 'App',
    app: { ...app, buildsWith: 'the Connect SDK', output: 'dist' },
  },
});

const PULSE = appIn({
  id: 'pulse',
  name: 'Pulse',
  icon: 'activity',
  description: 'How each day went',
});

export const localApps = Fake.make({
  name: 'localApps',
  state: State,
  initial: {
    made: [],
    hasSdk: true,
    code: 1,
    breaks: false,
    held: false,
    builds: 0,
  },
  controls: {
    MakeApp: change(
      { made: [PULSE] },
      'Makes Pulse in Connect’s own folder, as an agent in a terminal would.',
    ),
    LoseSdk: change(
      { hasSdk: false },
      'Takes the Connect SDK off the Computer, so no App can be made.',
    ),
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
    Layer.succeed(LocalApps)({
      made: Effect.map(SubscriptionRef.get(state), ({ made }) => made),
      placeFor: (id) =>
        Effect.gen(function* () {
          const { made, hasSdk } = yield* SubscriptionRef.get(state);
          if (!hasSdk) return yield* new NotMade({ message: NO_SDK });
          const place = `${SOURCES}/${id}`;
          return made.some(({ path }) => path === place)
            ? yield* new NotMade({
                message: `There is already something in ${place}`,
              })
            : place;
        }),
      create: ({ id, name, icon, description }) =>
        Effect.gen(function* () {
          const { made, hasSdk } = yield* SubscriptionRef.get(state);
          if (!hasSdk) return yield* new NotMade({ message: NO_SDK });
          const one = appIn({ id, name, icon, description });
          if (!made.some((before) => before.path === one.path))
            yield* SubscriptionRef.update(state, (now) => ({
              ...now,
              made: [...now.made, one],
            }));
          return one.path;
        }),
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
