import { Effect, Schema, Stream } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Wire } from '@kestack/std-toolkit/replica';
import type { VaultRecords } from '../../../db/index.ts';
import { Letter, VaultApi } from '../../contract/index.ts';

const toWire = Schema.encodeEffect(Letter.entity);
const fromWire = Schema.decodeUnknownEffect(Letter.entity);

const letterOf = (wire: Wire) => Effect.orDie(fromWire(wire));

const wireOf = (letter: Entity<Letter>) =>
  Effect.orDie(toWire(letter)) as Effect.Effect<Wire>;

const account = Effect.map(Authz.User, ({ user }) => user.id);

export const vaultHandlers = (
  records: VaultRecords,
  handle: Effect.Effect<string>,
) =>
  VaultApi.toLayer({
    Letters: ({ after }) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const cursor = after === null ? null : yield* wireOf(after);
          return records
            .letters(yield* account, cursor)
            .pipe(Stream.mapEffect((page) => Effect.forEach(page, letterOf)));
        }),
      ),
    Save: (draft) =>
      Effect.gen(function* () {
        return yield* letterOf(yield* records.save(yield* account, draft));
      }),
    Remove: ({ id }) =>
      Effect.gen(function* () {
        return yield* letterOf(yield* records.remove(yield* account, id));
      }),
    Move: (spot) =>
      Effect.flatMap(account, (mine) => records.moved(mine, spot)),
    Me: () =>
      Effect.gen(function* () {
        const { user } = yield* Authz.User;
        return yield* records.met({
          account: user.id,
          name: user.name,
          handle: yield* handle,
        });
      }),
  });
