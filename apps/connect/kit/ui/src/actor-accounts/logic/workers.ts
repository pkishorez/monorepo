import { Cause, Effect, Option, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Host } from '../../services/host/contract/index.js';
import { Opening } from '../../services/opening/contract/index.js';
import { applyPage, Transport } from '../../shared/index.js';
import type { AccountsShape } from './shared/index.js';

const WAIT = 2_000;

const whyOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const ACCOUNT_GRACE = '50 millis';

export const workers: WorkersOf<typeof AccountsShape> = {
  drawn: {
    run: () =>
      Effect.flatMap(Host, (host) =>
        Stream.runForEach(host.page.pipe(Stream.zipWithIndex), ([page, at]) =>
          Effect.andThen(
            Effect.sync(() => applyPage(page)),
            at === 0 ? host.ready : Effect.void,
          ),
        ),
      ).pipe(Effect.catchCause(() => Effect.void)),
  },
  hosted: {
    run: (self) =>
      Effect.flatMap(Host, (host) =>
        Stream.runHead(
          Stream.merge(
            host.computers.pipe(Stream.map(({ account }) => account)),
            host.page.pipe(
              Stream.mapEffect(({ account }) =>
                account === undefined
                  ? Effect.as(Effect.sleep(ACCOUNT_GRACE), null)
                  : Effect.succeed(account),
              ),
            ),
          ),
        ),
      ).pipe(
        Effect.map(Option.getOrNull),
        Effect.catchCause(() => Effect.succeed(null)),
        Effect.flatMap((account) =>
          self.send({ _tag: 'HostAnswered', account }),
        ),
      ),
  },
  tidying: {
    run: () =>
      Effect.gen(function* () {
        const host = yield* Host;
        const { tidy } = yield* Opening;
        yield* Stream.runForEach(host.tidy, ({ id, plan }) =>
          tidy(plan).pipe(
            Effect.as(null),
            Effect.catchCause((cause) =>
              Effect.succeed(whyOf(Cause.squash(cause)).slice(0, 2000)),
            ),
            Effect.flatMap((failed) => host.tidied({ id, failed })),
          ),
        );
      }).pipe(Effect.catchCause(() => Effect.void)),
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
