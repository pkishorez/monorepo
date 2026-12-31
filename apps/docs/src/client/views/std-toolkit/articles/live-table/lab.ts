import type { Effect } from 'effect';
import type { StdTable, StdTableService } from '@kestack/std-toolkit/table';

export type Action<Name extends string> = {
  readonly label: string;
  readonly run: (
    pressed: number,
  ) => Effect.Effect<unknown, unknown, StdTableService<Name>>;
};

export type Read<Name extends string> = {
  readonly label: string;
  readonly effect: Effect.Effect<
    ReadonlyArray<unknown>,
    unknown,
    StdTableService<Name>
  >;
};

export type Lab<Name extends string = string> = {
  readonly table: StdTable<Name>;
  readonly actions: ReadonlyArray<Action<Name>>;
  readonly read?: Read<Name>;
};

export const lab = <Name extends string>(options: Lab<Name>): Lab<Name> =>
  options;
