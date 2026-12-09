import { Context, Effect, Exit, Schema, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { describe, expect, it } from 'vitest';
import { type ConnectServerHostService, Plugin } from '../index.js';

const tableNamed = (name: string) => {
  const definition = StdTable.define(name).primary('pk', 'sk').build();
  const rows = definition
    .entity(EntityESchema.make('Row', 'id', { text: Schema.String }).build())
    .primary({ pk: ['text'] })
    .build();
  return StdTable.make(definition, { rows });
};

const opened: Array<string> = [];

const host: ConnectServerHostService = {
  table: (source) =>
    Effect.sync(() => {
      opened.push(source.logicalName);
      return Context.empty() as never;
    }),
  status: () => Effect.void,
  directory: Stream.empty,
  assets: {} as ConnectServerHostService['assets'],
};

describe('a Plugin Server’s tables', () => {
  const declared = tableNamed('declared');
  const other = tableNamed('other');
  const guarded = Plugin.hostFor({ tables: [declared] }, host);

  it('opens a table it declares', async () => {
    await Effect.runPromise(guarded.table(declared));
    expect(opened).toEqual(['declared']);
  });

  it('cannot open a table it does not declare, so every stored shape is checked on Upload', async () => {
    const exit = await Effect.runPromiseExit(guarded.table(other));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(opened).toEqual(['declared']);
  });
});
