import { Context, Effect, Schema, Stream } from 'effect';
import { ComputerKind } from '@kestack/connect-plugin-contract/shared';
import {
  type CollectionDef,
  Replica,
  type ReplicaResult,
  Sync,
} from '@kestack/replica-toolkit';
import { type Computer, Transport, usable } from './transport.js';

export class Account extends Context.Service<Account, string>()(
  '@kestack/connect-plugin/Account',
) {}

export const ComputerGroup = Replica.root().child('computer');

export type PluginCollection<Name extends string, Row> = CollectionDef<
  Name,
  Row,
  { readonly computer: string },
  Transport | Account
>;

export type AnyCollection = PluginCollection<any, any>;

export const sessionHere = Stream.unwrap(
  Effect.gen(function* () {
    const transport = yield* Transport;
    const account = yield* Account;
    return transport.session.pipe(
      Stream.filter((session) => session.account === account),
    );
  }),
);

const LastSeen = Schema.Struct({
  computers: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      online: Schema.Boolean,
      kind: Schema.NullOr(ComputerKind),
    }),
  ),
});

export const Computers = Replica.single('computers', {
  schema: LastSeen,
  gcTime: '30 seconds',
  sync: () =>
    Sync.snapshot({
      subscribe: () =>
        sessionHere.pipe(
          Stream.map(({ computers }): ReadonlyArray<typeof LastSeen.Type> => [
            {
              computers: computers.map((computer) => ({
                id: computer.id,
                name: computer.name,
                online: usable(computer),
                kind: computer.kind ?? null,
              })),
            },
          ]),
        ),
    }),
});

const PickedRow = Schema.Struct({
  id: Schema.Literal('picked'),
  computer: Schema.String,
});

export const PickedRows = Replica.collection('picked', {
  schema: PickedRow,
  id: 'id',
});

export const Picked = Replica.query('Connect.Picked', {
  requires: { picked: PickedRows },
  query:
    (_args, { picked }) =>
    (q) =>
      q.from({ picked: picked.at() }),
});

export const pick = (computer: string) =>
  PickedRows.effect.upsert([{ id: 'picked', computer }]);

export const lastSeenOf = (
  result: ReplicaResult<typeof LastSeen.Type, unknown>,
): ReadonlyArray<Computer> =>
  result._tag === 'Pending' ? [] : (result.value?.computers ?? []);

export const pickedOf = (
  result: ReplicaResult<ReadonlyArray<{ readonly computer: string }>, unknown>,
): string | null =>
  result._tag === 'Pending' ? null : (result.value?.[0]?.computer ?? null);
