import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Host } from '../../services/host/contract/index.js';
import { Opening } from '../../services/opening/contract/index.js';
import { applyInsets, Transport } from '../../shared/index.js';
import type { AccountsShape } from './shared/index.js';

const WAIT = 2_000;

export const workers: WorkersOf<typeof AccountsShape> = {
  hosted: {
    run: (self) =>
      Effect.gen(function* () {
        const host = yield* Host;
        let answered = false;
        const answer = (account: string | null) =>
          answered
            ? Effect.void
            : Effect.andThen(
                Effect.sync(() => void (answered = true)),
                self.send({ _tag: 'HostAnswered', account }),
              );
        yield* Stream.runForEach(host.state, (next) =>
          Effect.gen(function* () {
            if (host.framed) applyInsets(next.insets, next.screen);
            if (answered) return;
            yield* answer(host.framed ? (next.account ?? null) : null);
            yield* host.ready;
          }),
        ).pipe(
          Effect.catchCause(() => Effect.void),
          Effect.ensuring(answer(null)),
        );
      }),
  },
  reached: {
    run: (self) =>
      Effect.flatMap(Transport, ({ reach }) =>
        Stream.runForEach(reach, (now) =>
          self.send({ _tag: 'Reached', reach: now }),
        ),
      ),
  },
  session: {
    run: (self) =>
      Effect.flatMap(Transport, ({ session }) =>
        Stream.runForEach(session, ({ account }) =>
          self.send({ _tag: 'SessionAnswered', account }),
        ),
      ).pipe(Effect.catchCause(() => Effect.void)),
  },
  waiting: {
    run: (self) =>
      Effect.andThen(Effect.sleep(WAIT), self.send({ _tag: 'Waited' })),
  },
};

export const recallingWorkers: WorkersOf<typeof AccountsShape, 'Recalling'> = {
  recall: {
    run: (self) =>
      Effect.flatMap(Opening, ({ lastAccount }) =>
        Effect.flatMap(lastAccount, (account) =>
          self.send({ _tag: 'Recalled', account }),
        ),
      ),
  },
};

export const openWorkers: WorkersOf<typeof AccountsShape, 'Open'> = {
  remember: {
    each: ({ state }) => [state.account],
    run: (_, account) =>
      Effect.flatMap(Opening, ({ remember }) => remember(account)),
  },
};

export const clearingWorkers: WorkersOf<typeof AccountsShape, 'Clearing'> = {
  clear: {
    run: (self) =>
      Effect.flatMap(Opening, ({ clear, reload }) =>
        Effect.andThen(clear, reload).pipe(
          Effect.catch(({ why }) => self.send({ _tag: 'NotCleared', why })),
        ),
      ),
  },
};
