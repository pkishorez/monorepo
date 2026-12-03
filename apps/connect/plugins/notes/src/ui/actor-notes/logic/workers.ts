import { Cause, Clock, Effect, Stream } from 'effect';
import { PluginUi, whyOf } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '@kestack/connect-plugin-notes/api';
import type { Heard } from './shared/index.ts';

export const data = {
  notes: {
    read: ({ set }: { readonly set: (heard: Heard) => Effect.Effect<void> }) =>
      Effect.gen(function* () {
        const api = yield* PluginUi.api(NotesPlugin);
        let listed = false;
        yield* Stream.runForEach(api.Watch(), (notes) =>
          Effect.flatMap(Clock.currentTimeMillis, (at) => {
            listed = true;
            return set({ _tag: 'Listed', notes, at });
          }),
        ).pipe(
          Effect.catchCause((cause) =>
            listed || Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : set({ _tag: 'Failed', why: whyOf(cause) }),
          ),
        );
      }),
  },
};
