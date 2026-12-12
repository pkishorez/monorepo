import { Effect, Exit, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import {
  localVersion,
  readTables,
  releaseAsset,
  releaseTag,
  tableBreaks,
  versionOfTag,
} from '../index.js';

const table = () => {
  const definition = StdTable.define('rows').primary('pk', 'sk').build();
  const rows = definition
    .entity(EntityESchema.make('Row', 'id', { text: Schema.String }).build())
    .primary({ pk: ['text'] })
    .build();
  return StdTable.make(definition, { rows });
};

const grown = () => {
  const definition = StdTable.define('rows').primary('pk', 'sk').build();
  const rows = definition
    .entity(
      EntityESchema.make('Row', 'id', { text: Schema.String })
        .evolve('v2', { done: Schema.Boolean }, (v1) => ({
          ...v1,
          done: false,
        }))
        .build(),
    )
    .primary({ pk: ['text'] })
    .build();
  return StdTable.make(definition, { rows });
};

const retyped = () => {
  const definition = StdTable.define('rows').primary('pk', 'sk').build();
  const rows = definition
    .entity(EntityESchema.make('Row', 'id', { text: Schema.Finite }).build())
    .primary({ pk: ['text'] })
    .build();
  return StdTable.make(definition, { rows });
};

const textOf = async (made: Parameters<typeof TableSnapshot.capture>[0]) =>
  JSON.stringify([
    await Effect.runPromise(
      TableSnapshot.serialize(TableSnapshot.capture(made)),
    ),
  ]);

describe('tables.json', () => {
  it('reads the snapshot of every table a Plugin declares', async () => {
    const read = await Effect.runPromise(readTables(await textOf(table())));
    expect(read.map(({ logicalName }) => logicalName)).toEqual(['rows']);
  });

  it('refuses what is not a list of table snapshots', async () => {
    for (const text of ['nope', '{}', '[{"logicalName":"rows"}]'])
      expect(
        Exit.isFailure(await Effect.runPromiseExit(readTables(text))),
      ).toBe(true);
  });
});

describe('the table check before an update', () => {
  it('finds nothing to break when a Version only adds', async () => {
    const before = await textOf(table());
    const after = await textOf(grown());
    expect(await Effect.runPromise(tableBreaks([before], after))).toEqual([]);
  });

  it('names each change that would break what an earlier Version stored', async () => {
    const before = await textOf(table());
    const breaks = await Effect.runPromise(
      tableBreaks([before], await textOf(retyped())),
    );
    expect(breaks.length).toBeGreaterThan(0);
    expect(breaks.every((line) => line.startsWith('table rows'))).toBe(true);
  });

  it('takes a table no longer declared as a break', async () => {
    const before = await textOf(table());
    expect(await Effect.runPromise(tableBreaks([before], null))).toEqual([
      'table rows is no longer declared',
    ]);
  });
});

describe('a Release', () => {
  it('is tagged <plugin>@<version> with a <plugin>-<version>.tgz asset', () => {
    expect(releaseTag('todos', '0.0.4')).toBe('todos@0.0.4');
    expect(releaseAsset('todos', '0.0.4')).toBe('todos-0.0.4.tgz');
  });

  it('reads the Version of a tag only for its own Plugin and a semver', () => {
    expect(versionOfTag('todos', 'todos@0.0.4')).toBe('0.0.4');
    expect(versionOfTag('todos', 'todos-extra@0.0.4')).toBeNull();
    expect(versionOfTag('todos', 'todos@latest')).toBeNull();
  });

  it('names a local build by its content hash', () => {
    expect(localVersion('abcdef0123456789')).toBe('local-abcdef012345');
  });
});
