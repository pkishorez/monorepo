import { Effect, Stream, SubscriptionRef } from 'effect';
import type { Edges } from '../../edges/index.ts';
import {
  HARNESSES,
  type Harness,
  type HarnessCard,
  HarnessFailed,
  HarnessNotEnabled,
  HarnessNotReady,
  MODELS,
} from '../../plugin.ts';
import type { Store } from '../store/index.ts';
import { CHECKING, type Detected, detect } from './detect.ts';
import { testPrompt } from './prompt.ts';

type Found = ReadonlyMap<Harness, Detected>;

const checkingAll: Found = new Map(
  HARNESSES.map((harness) => [
    harness,
    { found: CHECKING, models: MODELS[harness] },
  ]),
);

const cardOf = (
  harness: Harness,
  found: Found,
  enabled: ReadonlySet<Harness>,
): HarnessCard => {
  const detected = found.get(harness) ?? checkingAll.get(harness)!;
  return {
    harness,
    found: detected.found,
    enabled: enabled.has(harness),
    models: detected.models,
  };
};

const whyNotReady = ({ found }: Detected): string | null => {
  switch (found._tag) {
    case 'Ready':
      return null;
    case 'Checking':
      return 'It is still being checked';
    case 'SignedOut':
      return `It is not signed in: run ${found.signIn}`;
    case 'Missing':
      return `It is not installed: ${found.install}`;
    case 'Failed':
      return found.why;
  }
};

export const openHarnesses = (settings: Store['settings']) =>
  Effect.gen(function* () {
    const edges = yield* Effect.context<Edges>();
    const found = yield* SubscriptionRef.make(checkingAll);
    const enabled = yield* SubscriptionRef.make<ReadonlySet<Harness>>(
      new Set(yield* settings.enabled),
    );

    const checkOne = (harness: Harness) =>
      Effect.flatMap(detect(harness), (detected) =>
        SubscriptionRef.update(found, (now) =>
          new Map(now).set(harness, detected),
        ),
      ).pipe(Effect.provideContext(edges));

    const check = Effect.andThen(
      SubscriptionRef.set(found, checkingAll),
      Effect.forEach(HARNESSES, checkOne, {
        concurrency: 'unbounded',
        discard: true,
      }),
    );

    const card = (harness: Harness) =>
      Effect.gen(function* () {
        return cardOf(
          harness,
          yield* SubscriptionRef.get(found),
          yield* SubscriptionRef.get(enabled),
        );
      });

    const setEnabled = (harness: Harness, on: boolean) =>
      Effect.gen(function* () {
        yield* settings.setEnabled(harness, on);
        yield* SubscriptionRef.update(enabled, (now) => {
          const next = new Set(now);
          if (on) next.add(harness);
          else next.delete(harness);
          return next;
        });
        return yield* card(harness);
      });

    yield* Effect.forkScoped(check);

    return {
      cards: Stream.zipLatest(
        SubscriptionRef.changes(found),
        SubscriptionRef.changes(enabled),
      ).pipe(
        Stream.map(([now, on]) =>
          HARNESSES.map((harness) => cardOf(harness, now, on)),
        ),
      ),
      check,
      enable: (harness: Harness) =>
        Effect.gen(function* () {
          const detected = (yield* SubscriptionRef.get(found)).get(harness)!;
          const why = whyNotReady(detected);
          if (why !== null) return yield* new HarnessNotReady({ harness, why });
          return yield* setEnabled(harness, true);
        }),
      disable: (harness: Harness) => setEnabled(harness, false),
      isEnabled: (harness: Harness) =>
        Effect.map(SubscriptionRef.get(enabled), (on) => on.has(harness)),
      autoMode: (harness: Harness, model: string) =>
        Effect.map(
          SubscriptionRef.get(found),
          (now) =>
            (now.get(harness)?.models ?? MODELS[harness]).find(
              ({ id }) => id === model,
            )?.autoMode ?? true,
        ),
      test: (harness: Harness) =>
        Effect.gen(function* () {
          if (!(yield* SubscriptionRef.get(enabled)).has(harness))
            return yield* new HarnessNotEnabled({ harness });
          return yield* testPrompt(harness).pipe(
            Effect.provideContext(edges),
            Effect.mapError((why) => new HarnessFailed({ harness, why })),
          );
        }),
    };
  });

export type Harnesses = Effect.Success<ReturnType<typeof openHarnesses>>;
