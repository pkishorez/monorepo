import { Context, Effect, Schema, Stream } from 'effect';
import { ComputerKind } from '@kestack/connect-protocol/heartbeat';
import { nextUlid } from '@kestack/std-toolkit/core';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  Replica,
  type ReadResult,
  type Row,
  type Wire,
  wholeList,
} from '@kestack/std-toolkit/replica';
import { whyOf } from '../../working.js';
import { type Computer, Transport } from '../../transport.js';

export class Account extends Context.Service<Account, string>()(
  '@kestack/connect-plugin/Account',
) {}

export const ComputerRow = EntityESchema.make('Computer', 'id', {
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.NullOr(ComputerKind),
  order: Schema.Finite,
}).build();

export const PickedRow = EntityESchema.make('Picked', 'id', {
  computer: Schema.String,
}).build();

const PICKED = 'picked';

export const sessionHere = Stream.unwrap(
  Effect.gen(function* () {
    const transport = yield* Transport;
    const account = yield* Account;
    return transport.session.pipe(
      Stream.filter((session) => session.account === account),
    );
  }),
);

export const Connect = Replica.make('connect', {
  gcTime: '30 seconds',
  collections: {
    computers: {
      schema: ComputerRow,
      sync: wholeList({
        schema: ComputerRow,
        read: () =>
          sessionHere.pipe(
            Stream.map(({ computers }) =>
              computers.map((computer, order) => ({
                id: computer.id,
                name: computer.name,
                online: computer.online && whyOf(computer) === null,
                kind: computer.kind ?? null,
                order,
              })),
            ),
          ),
      }),
    },
    picked: { schema: PickedRow },
  },
});

export const Computers = Replica.read('Connect.Computers', {
  uses: [Connect],
  args: Schema.Struct({}),
  query: () => (q) =>
    q
      .from({ computer: Connect.at().computers })
      .orderBy(({ computer }) => computer.order),
});

export const Picked = Replica.read('Connect.Picked', {
  uses: [Connect],
  args: Schema.Struct({}),
  query: () => (q) => q.from({ picked: Connect.at().picked }),
});

const encodePicked = Schema.encodeEffect(PickedRow.entity);

const picking = Replica.mutation('Connect.pick', {
  uses: [Connect],
  into: () => [Connect.at()],
  run: ({ computer }: { readonly computer: string }) =>
    Effect.flatMap(nextUlid, (_u) =>
      encodePicked({
        value: { id: PICKED, computer },
        meta: {
          _e: PickedRow.name,
          _v: PickedRow.latestVersion,
          _u,
          _d: false,
        },
      }),
    ).pipe(
      Effect.map((wire) => [wire as Wire]),
      Effect.orDie,
    ),
});

export const pick = (computer: string) => Effect.asVoid(picking({ computer }));

type ComputerOf = Row<typeof ComputerRow>;

export const computersOf = (
  result: ReadResult<ComputerOf>,
): ReadonlyArray<Computer> => {
  if (result._tag === 'Pending') return [];
  const fresh = result._tag === 'Success' && !result.stale;
  return (result.value ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    online: fresh && row.online,
    kind: row.kind,
  }));
};

export const pickedOf = (
  result: ReadResult<Row<typeof PickedRow>>,
): string | null =>
  result._tag === 'Pending' ? null : (result.value?.[0]?.computer ?? null);
