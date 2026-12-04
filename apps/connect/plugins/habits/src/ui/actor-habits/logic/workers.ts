import { Cause, Effect, Stream } from 'effect';
import { PluginUi, whyOf } from '@kestack/connect-plugin/ui';
import { dayOf, HabitsPlugin } from '@kestack/connect-plugin-habits/api';
import type { Watched } from './shared/index.ts';

const LOOK_AGAIN_AFTER = 1_000;

const untilTomorrow = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
  now.getTime();

const shownAgain = Effect.callback<void>((resume) => {
  const look = () => resume(Effect.void);
  document.addEventListener('visibilitychange', look);
  return Effect.sync(() =>
    document.removeEventListener('visibilitychange', look),
  );
});

export const data = {
  watched: {
    read: ({
      set,
    }: {
      readonly set: (watched: Watched) => Effect.Effect<void>;
    }) =>
      Effect.gen(function* () {
        const api = yield* PluginUi.api(HabitsPlugin);
        let count = 0;
        yield* Stream.runForEach(api.Watch(), (habits) => {
          count += 1;
          return set({ _tag: 'Heard', habits, count });
        }).pipe(
          Effect.catchCause((cause) =>
            count > 0 || Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : set({ _tag: 'Failed', why: whyOf(cause) }),
          ),
        );
      }),
  },
  today: {
    read: ({ set }: { readonly set: (today: string) => Effect.Effect<void> }) =>
      Effect.forever(
        Effect.gen(function* () {
          const now = new Date();
          yield* set(dayOf(now));
          yield* Effect.raceFirst(
            Effect.sleep(untilTomorrow(now) + LOOK_AGAIN_AFTER),
            shownAgain,
          );
        }),
      ),
  },
};
