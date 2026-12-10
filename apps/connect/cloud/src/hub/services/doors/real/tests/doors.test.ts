import 'fake-indexeddb/auto';
import { Context, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import type { Tidy } from '@kestack/connect-protocol/forward';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { describe, expect, it } from 'vitest';
import { Databases } from '../../../databases/contract/index.ts';
import { Network } from '../../../network/contract/index.ts';
import { Doors } from '../../contract/index.ts';
import { doorsWith } from '../index.ts';

interface Sent {
  readonly plugin: string;
  readonly plan: Tidy;
}

let named = 0;

const doorsOn = Effect.fn(function* (name: string) {
  const online = yield* SubscriptionRef.make(true);
  const answering = yield* SubscriptionRef.make(true);
  const sent: Array<Sent> = [];
  const deliver = (plugin: string, plan: Tidy) =>
    Effect.flatMap(SubscriptionRef.get(answering), (yes) =>
      yes
        ? Effect.sync(() => void sent.push({ plugin, plan }))
        : Effect.fail('the door did not answer'),
    );
  const network = Layer.succeed(
    Network,
    Network.of({ online: SubscriptionRef.changes(online), retry: Effect.void }),
  );
  const layer = doorsWith(deliver).pipe(
    Layer.provide(network),
    Layer.provide(IDB.under(Databases, name, { tidy: false })),
  );
  const doors = Context.get(yield* Layer.build(layer), Doors);
  return { doors, online, answering, sent };
});

const settled = Effect.promise(
  () => new Promise((done) => setTimeout(done, 50)),
);

const knownTo = (doors: Doors['Service'], account: string) =>
  doors.known(account).pipe(
    Stream.take(1),
    Stream.runCollect,
    Effect.map((all) => [...all][0]),
  );

const run = <A>(body: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(body));

describe('the doors', () => {
  it('tell a door the Computers an account keeps, once', () =>
    run(
      Effect.gen(function* () {
        const { doors, sent } = yield* doorsOn(`doors-${named++}`);
        yield* doors.opened('todos', 'ada');
        yield* doors.keepComputers('todos', 'ada', ['mini']);
        yield* doors.keepComputers('todos', 'ada', ['mini']);
        yield* settled;
        expect(sent).toEqual([
          {
            plugin: 'todos',
            plan: { _tag: 'Computers', account: 'ada', keep: ['mini'] },
          },
        ]);
      }),
    ));

  it('wait while offline or unanswered, then tell the door', () =>
    run(
      Effect.gen(function* () {
        const { doors, online, answering, sent } = yield* doorsOn(
          `doors-${named++}`,
        );
        yield* doors.opened('todos', 'ada');
        yield* SubscriptionRef.set(answering, false);
        yield* doors.keepComputers('todos', 'ada', []);
        yield* settled;
        expect(sent).toEqual([]);
        yield* SubscriptionRef.set(online, false);
        yield* SubscriptionRef.set(answering, true);
        yield* settled;
        expect(sent).toEqual([]);
        yield* SubscriptionRef.set(online, true);
        yield* settled;
        expect(sent.map(({ plan }) => plan)).toEqual([
          { _tag: 'Computers', account: 'ada', keep: [] },
        ]);
      }),
    ));

  it('forget a door once it was told to keep no account', () =>
    run(
      Effect.gen(function* () {
        const name = `doors-${named++}`;
        const first = yield* doorsOn(name);
        yield* first.doors.opened('todos', 'ada');
        expect(yield* knownTo(first.doors, 'ada')).toEqual(['todos']);
        yield* first.doors.keepAccounts([]);
        yield* settled;
        expect(first.sent.map(({ plan }) => plan)).toEqual([
          { _tag: 'Accounts', keep: [] },
        ]);
        expect(yield* knownTo(first.doors, 'ada')).toEqual([]);
        const again = yield* doorsOn(name);
        expect(yield* knownTo(again.doors, 'ada')).toEqual([]);
      }),
    ));

  it('remember the doors after a reload', () =>
    run(
      Effect.gen(function* () {
        const name = `doors-${named++}`;
        const first = yield* doorsOn(name);
        yield* first.doors.opened('todos', 'ada');
        yield* settled;
        const again = yield* doorsOn(name);
        expect(yield* knownTo(again.doors, 'ada')).toEqual(['todos']);
      }),
    ));
});
