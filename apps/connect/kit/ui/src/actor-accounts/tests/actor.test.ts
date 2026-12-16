import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { Host } from '../../services/host/contract/index.ts';
import { fakeHost } from '../../services/host/fake/index.ts';
import { Opening } from '../../services/opening/contract/index.ts';
import { type Session, Transports } from '../../shared/index.ts';
import { Accounts } from '../index.ts';

const sessionOf = (account: string): Session => ({ account, computers: [] });

const openingOf = (last: string | null, remembered: Array<string>) =>
  Layer.succeed(
    Opening,
    Opening.of({
      lastAccount: Effect.succeed(last),
      remember: (account) => Effect.sync(() => void remembered.push(account)),
      clear: Effect.void,
      reload: Effect.void,
      tidy: () => Effect.void,
    }),
  );

const hostWith = (computers: Host['Service']['computers']) =>
  Layer.effect(
    Host,
    Effect.map(Effect.service(Host), (base) => Host.of({ ...base, computers })),
  ).pipe(Layer.provide(fakeHost().layer));

const run = <A>(
  layer: Layer.Layer<any>,
  body: (
    runtime: ReturnType<typeof Runtime.make<typeof Accounts>>,
  ) => Effect.Effect<A>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(Runtime.scoped(Accounts, { layer }), (runtime) =>
        body(runtime as never),
      ),
    ),
  );

const openOn = (
  runtime: ReturnType<typeof Runtime.make<typeof Accounts>>,
  account: string,
) =>
  runtime.root
    .until(
      (accounts) =>
        accounts.state._tag === 'Open' && accounts.state.account === account,
    )
    .pipe(Effect.timeout('2 seconds'), Effect.orDie);

describe('the account the app opens', () => {
  it('opens on the device’s last account when the Hub’s watch ends before it says anything', async () => {
    const remembered: Array<string> = [];
    await run(
      Layer.mergeAll(
        hostWith(Stream.empty),
        Transports.fake({
          session: Stream.never,
        }),
        openingOf('ada', remembered),
      ),
      (runtime) => openOn(runtime, 'ada'),
    );
  });

  it('opens offline on the account the Hub says its page is for, with no word of any Computer', async () => {
    await run(
      Layer.mergeAll(
        Layer.effect(
          Host,
          Effect.map(Effect.service(Host), (base) =>
            Host.of({
              ...base,
              computers: Stream.never,
              page: base.page.pipe(
                Stream.map((page) => ({ ...page, account: 'ada' })),
              ),
            }),
          ),
        ).pipe(Layer.provide(fakeHost().layer)),
        Transports.fake({ session: Stream.never }),
        openingOf('bob', []),
      ),
      (runtime) => openOn(runtime, 'ada'),
    );
  });

  it('opens the account Connect answers while the Hub is still silent, not the Hub’s late one', async () => {
    const hub = Effect.runSync(SubscriptionRef.make(false));
    await run(
      Layer.mergeAll(
        hostWith(
          SubscriptionRef.changes(hub).pipe(
            Stream.filter((answered) => answered),
            Stream.map(() => ({
              account: 'ada',
              storage: 'ephemeral' as const,
              computers: [],
            })),
          ),
        ),
        Transports.fake({
          session: Stream.concat(Stream.make(sessionOf('bob')), Stream.never),
        }),
        openingOf(null, []),
      ),
      (runtime) =>
        Effect.gen(function* () {
          yield* runtime.root
            .until((accounts) => accounts.model.heard === 'bob')
            .pipe(Effect.timeout('2 seconds'), Effect.orDie);
          expect(runtime.root.state._tag).toBe('Opening');
          yield* SubscriptionRef.set(hub, true);
          yield* openOn(runtime, 'bob');
        }),
    );
  });

  it('switches to the account a new Session answers, and remembers each', async () => {
    const session = Effect.runSync(SubscriptionRef.make(sessionOf('ada')));
    const remembered: Array<string> = [];
    await run(
      Layer.mergeAll(
        hostWith(Stream.empty),
        Transports.fake({
          session: SubscriptionRef.changes(session),
        }),
        openingOf(null, remembered),
      ),
      (runtime) =>
        Effect.gen(function* () {
          yield* openOn(runtime, 'ada');
          yield* SubscriptionRef.set(session, sessionOf('bob'));
          yield* openOn(runtime, 'bob');
          yield* Effect.promise(async () => {
            for (let tries = 0; tries < 50 && remembered.length < 2; tries++)
              await new Promise((done) => setTimeout(done, 10));
          });
          expect(remembered).toEqual(['ada', 'bob']);
        }),
    );
  });
});
