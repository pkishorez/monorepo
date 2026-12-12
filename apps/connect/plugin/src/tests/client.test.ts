import { Effect, Layer, type Scope, SubscriptionRef } from 'effect';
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
});
