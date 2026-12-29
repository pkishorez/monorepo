import { Schema } from 'effect';
import { nameApart } from '@kestack/connect-contracts/mcp';
import type { Computer } from '../shape.ts';

export const NamedComputer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  apps: Schema.Array(Schema.String),
  isHere: Schema.Boolean,
});

export const namedComputers = ({
  computerId,
  computers,
}: {
  readonly computerId: string;
  readonly computers: ReadonlyArray<Computer>;
}): ReadonlyArray<NamedComputer> =>
  computers
    .map((computer) => ({
      computerId: computer.computerId,
      name: nameApart(computers, computer),
      apps: computer.apps,
      isHere: computer.computerId === computerId,
    }))
    .toSorted((one, other) => Number(other.isHere) - Number(one.isHere));

export type NamedComputer = typeof NamedComputer.Type;
