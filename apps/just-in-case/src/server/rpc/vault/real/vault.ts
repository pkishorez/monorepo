import { Effect, Schema, Stream } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Wire } from '@kestack/std-toolkit/replica';
import type { VaultRecords, Writer } from '../../../db/index.ts';
import { Letter, VaultApi } from '../../contract/index.ts';

const toWire = Schema.encodeEffect(Letter.entity);
const fromWire = Schema.decodeUnknownEffect(Letter.entity);

const letterOf = (wire: Wire) => Effect.orDie(fromWire(wire));

const wireOf = (letter: Entity<Letter>) =>
  Effect.orDie(toWire(letter)) as Effect.Effect<Wire>;

const writer = Effect.map(Authz.User, ({ user }): Writer => ({
  account: user.id,
  name: user.name,
}));

export const vaultHandlers = (records: VaultRecords) =>
  VaultApi.toLayer({
    Letters: ({ after }) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const { account } = yield* writer;
          const cursor = after === null ? null : yield* wireOf(after);
          return records
            .letters(account, cursor)
            .pipe(Stream.mapEffect((page) => Effect.forEach(page, letterOf)));
        }),
      ),
    Save: (draft) =>
      Effect.gen(function* () {
        const who = yield* writer;
        return yield* letterOf(yield* records.save(who, draft));
      }),
    Remove: ({ id }) =>
      Effect.gen(function* () {
        const { account } = yield* writer;
        return yield* letterOf(yield* records.remove(account, id));
      }),
    Pulse: () =>
      Stream.unwrap(
        Effect.map(writer, ({ account }) => records.pulse(account)),
      ),
    CheckIn: () => Effect.flatMap(writer, records.checkIn),
    SetWait: ({ waitDays }) =>
      Effect.flatMap(writer, (who) => records.setWait(who, waitDays)),
  });
