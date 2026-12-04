import { Deferred, Effect, Layer, Semaphore } from 'effect';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import type { MessagePage } from '@kestack/connect-plugin-code/api';
import {
  codeAt,
  plainly,
  type SessionAt,
} from '../../../logic/shared/index.ts';
import { TailFailed, Tails } from '../contract/index.ts';
import { emptyPools, fetched, opened, pageIn, type Pools } from './pools.ts';

const AT_ONCE = 2;

const idOf = ({ key, session }: SessionAt) => `${key}/${session}`;

export const tailsLayer = Layer.effect(
  Tails,
  Effect.gen(function* () {
    const host = yield* ConnectUiHost;
    const scope = yield* Effect.scope;
    const permits = yield* Semaphore.make(AT_ONCE);
    const running = new Map<
      string,
      Deferred.Deferred<MessagePage, TailFailed>
    >();
    let pools: Pools<MessagePage> = emptyPools();

    const fetch = ({ key, session }: SessionAt) =>
      codeAt(key).pipe(
        Effect.flatMap((code) => code.Messages({ session, before: null })),
        Effect.scoped,
        Effect.mapError(
          (error) => new TailFailed({ why: plainly(error).message }),
        ),
        Effect.provideService(ConnectUiHost, host),
      );

    const ahead = (at: SessionAt) =>
      Effect.suspend(() => {
        const id = idOf(at);
        if (pageIn(pools, id) !== null || running.has(id)) return Effect.void;
        const done = Deferred.makeUnsafe<MessagePage, TailFailed>();
        running.set(id, done);
        return fetch(at).pipe(
          Effect.tap((page) =>
            Effect.sync(() => {
              pools = fetched(pools, id, page);
            }),
          ),
          Semaphore.withPermit(permits),
          Effect.exit,
          Effect.flatMap((exit) => Deferred.done(done, exit)),
          Effect.ensuring(Effect.sync(() => running.delete(id))),
          Effect.forkIn(scope),
          Effect.asVoid,
        );
      });

    const open = (at: SessionAt) =>
      Effect.suspend(() => {
        const id = idOf(at);
        const kept = pageIn(pools, id);
        const waiting = running.get(id);
        const page =
          kept !== null
            ? Effect.succeed(kept)
            : waiting !== undefined
              ? Deferred.await(waiting)
              : fetch(at);
        return Effect.tap(page, (found) =>
          Effect.sync(() => {
            pools = opened(pools, id, found);
          }),
        );
      });

    const keep = (at: SessionAt, page: MessagePage) =>
      Effect.sync(() => {
        pools = opened(pools, idOf(at), page);
      });

    return Tails.of({ ahead, open, keep });
  }),
);
