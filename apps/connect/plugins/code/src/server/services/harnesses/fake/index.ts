import * as AntigravityFake from '@kestack/ai-toolkit/harness/antigravity/fake';
import * as ClaudeFake from '@kestack/ai-toolkit/harness/claude/fake';
import * as CodexFake from '@kestack/ai-toolkit/harness/codex/fake';
import { type Duration, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Harness, MODELS } from '../../../../contract/index.ts';
import { Harnesses } from '../contract/index.ts';
import { streaming } from './stream.ts';

export const HarnessesState = Schema.Struct({
  installed: Schema.Array(Harness),
  signedOut: Schema.Array(Harness),
});

const OnHarness = Schema.Struct({ harness: Harness });

const including = (all: ReadonlyArray<Harness>, harness: Harness) =>
  all.includes(harness) ? all : [...all, harness];

const without = (all: ReadonlyArray<Harness>, harness: Harness) =>
  all.filter((each) => each !== harness);

const turn = (
  change: (now: HarnessesState, harness: Harness) => HarnessesState,
) =>
  Fake.control(HarnessesState, OnHarness, ({ harness }, state) =>
    SubscriptionRef.update(state, (now) => change(now, harness)),
  );

export const harnesses = Fake.make({
  name: 'code.harnesses',
  state: HarnessesState,
  initial: { installed: ['claude', 'codex'], signedOut: ['codex'] },
  controls: {
    Install: turn((now, harness) => ({
      ...now,
      installed: including(now.installed, harness),
    })),
    Uninstall: turn((now, harness) => ({
      ...now,
      installed: without(now.installed, harness),
    })),
    SignIn: turn((now, harness) => ({
      ...now,
      signedOut: without(now.signedOut, harness),
    })),
    SignOut: turn((now, harness) => ({
      ...now,
      signedOut: including(now.signedOut, harness),
    })),
  },
  layer: (state) =>
    Layer.effect(
      Harnesses,
      Effect.gen(function* () {
        const programs = yield* Harnesses;
        return Harnesses.of({
          ...programs,
          found: (harness) =>
            Effect.flatMap(SubscriptionRef.get(state), (now) => {
              if (!now.installed.includes(harness))
                return Effect.succeed({
                  found: {
                    _tag: 'Missing',
                    install: Harnesses.HINTS[harness].install,
                  },
                  models: MODELS[harness],
                });
              if (now.signedOut.includes(harness))
                return Effect.succeed({
                  found: {
                    _tag: 'SignedOut',
                    signIn: Harnesses.HINTS[harness].signIn,
                  },
                  models: MODELS[harness],
                });
              return programs.found(harness);
            }),
        });
      }),
    ),
});

export const fakePrograms = (linger: Duration.Input) =>
  Layer.mergeAll(
    ClaudeFake.layer({
      linger,
      recordings: [...ClaudeFake.recordings, streaming],
    }),
    CodexFake.layer({ linger }),
    AntigravityFake.layer({ linger }),
  );

export type HarnessesState = typeof HarnessesState.Type;
