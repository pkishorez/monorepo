import { Cause, Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ConnectUiHost, PluginUi, whyOf } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '@kestack/connect-plugin-board/api';
import type { BoardShape } from './shared/index.ts';

export const workers: WorkersOf<typeof BoardShape> = {
  watch: {
    run: (self) =>
      Effect.gen(function* () {
        const api = yield* PluginUi.api(BoardPlugin);
        yield* Stream.runForEach(api.Watch(), (cards) =>
          self.send({ _tag: 'Watched', cards }),
        );
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'WatchFailed', why: whyOf(cause) }),
        ),
      ),
  },
  computer: {
    run: (self) =>
      Effect.gen(function* () {
        const host = yield* ConnectUiHost;
        yield* Stream.runForEach(
          host.state.pipe(
            Stream.map((state) => state.computer.name),
            Stream.changes,
          ),
          (name) => self.send({ _tag: 'ComputerNamed', name }),
        );
      }),
  },
};
