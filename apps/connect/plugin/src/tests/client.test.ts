import {
  Effect,
  Fiber,
  Layer,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin as Server } from '../server/index.ts';
import { type Computer, Plugin, Transports } from '../ui/index.ts';
import { NotesPlugin, notesServer } from './fixture.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const notes = Plugin.client(NotesPlugin);

const world = (
  computers: SubscriptionRef.SubscriptionRef<ReadonlyArray<Computer>>,
) =>
  Effect.gen(function* () {
    const mac = yield* Server.test(NotesPlugin, notesServer, {
      computer: 'mac',
    });
    const nas = yield* Server.test(NotesPlugin, notesServer, {
      computer: 'nas',
    });
    const protocols = new Map([
      ['mac', mac.protocol],
      ['nas', nas.protocol],
    ]);
    return Transports.fake({
      computers,
      protocol: (computer) =>
        protocols.get(computer) ?? Layer.effectContext(Effect.die(computer)),
    });
  });

const both: ReadonlyArray<Computer> = [
  { id: 'mac', name: 'Mac', online: true },
  { id: 'nas', name: 'NAS', online: true },
];

describe('Plugin.client', () => {
  it('calls one Computer, with its typed error', () =>
    live(
      Effect.gen(function* () {
        const transport = yield* world(yield* SubscriptionRef.make(both));
        yield* Effect.gen(function* () {
          const note = yield* notes.on('mac').add_note({ text: 'hi' });
          expect(yield* notes.on('mac').count()).toBe(1);
          expect(yield* notes.on('nas').count()).toBe(0);
          const missing = yield* Effect.flip(
            notes.on('nas').get_note({ id: note.id }),
          );
          expect(missing._tag).toBe('Missing');
        }).pipe(Effect.provide(transport));
      }),
    ));

  it('streams from every Computer, and keeps the last of one that goes away', () =>
    live(
      Effect.gen(function* () {
        const computers = yield* SubscriptionRef.make(both);
        const transport = yield* world(computers);
        const seen = yield* Stream.runCollect(
          notes.everywhere.ticks({ from: 1 }).pipe(
            Stream.filter(
              (all) => all.get('mac') === 3 && all.get('nas') === 3,
            ),
            Stream.take(1),
          ),
        ).pipe(Effect.provide(transport));
        expect(Array.from(seen).length).toBe(1);
        yield* SubscriptionRef.set(computers, [
          { id: 'mac', name: 'Mac', online: true },
          { id: 'nas', name: 'NAS', online: false },
        ]);
        const after = yield* Stream.runHead(
          notes.everywhere
            .ticks({ from: 1 })
            .pipe(Stream.filter((all) => all.get('mac') === 3)),
        ).pipe(Effect.provide(transport));
        expect(after._tag === 'Some' && after.value.get('nas')).toBe(3);
      }),
    ));

  it('follows the Computers', () =>
    live(
      Effect.gen(function* () {
        const computers = yield* SubscriptionRef.make(both);
        const transport = yield* world(computers);
        const heard = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(Plugin.computers, 2)).pipe(
            Effect.provide(transport),
          ),
        );
        yield* Effect.sleep('10 millis');
        yield* SubscriptionRef.set(computers, both.slice(0, 1));
        const lists = Array.from(yield* Fiber.join(heard));
        expect(lists.map((list) => list.length)).toEqual([2, 1]);
      }),
    ));
});
