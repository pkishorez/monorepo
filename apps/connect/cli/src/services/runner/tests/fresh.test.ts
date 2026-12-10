import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, folder } from '../../../tests/fixtures/versions.js';
import type { PluginHome } from '../contract/index.js';
import { begin, check } from '../real/fresh.js';

afterEach(cleanUp);

const rowsOf = (text: typeof Schema.String | typeof Schema.Finite) => {
  const definition = StdTable.define('rows').primary('pk', 'sk').build();
  const rows = definition
    .entity(EntityESchema.make('Row', 'id', { text }).build())
    .primary({ pk: ['text'] })
    .build();
  return StdTable.make(definition, { rows });
};

const tablesOf = (text: typeof Schema.String | typeof Schema.Finite) =>
  Effect.runPromise(
    TableSnapshot.serialize(TableSnapshot.capture(rowsOf(text))),
  ).then((snapshot) => JSON.stringify([snapshot]));

const homeOf = (): PluginHome => {
  const at = join(folder(), 'plugins', 'notes');
  const data = join(at, 'data');
  mkdirSync(join(data, 'files'), { recursive: true });
  writeFileSync(join(data, 'plugin.db'), 'rows');
  writeFileSync(join(data, 'plugin.db-wal'), 'wal');
  writeFileSync(join(data, 'files', 'photo.png'), 'photo');
  return { folder: at, data, log: join(at, 'plugin.log') };
};

const run = (
  home: PluginHome,
  version: string,
  fresh: boolean,
  tables: string | null = null,
) => Effect.runSync(begin({ home, version, tables, fresh }));

const checked = (home: PluginHome, tables: string | null) =>
  Effect.runSync(check({ home, tables }));

describe('beginning a Release on a Computer', () => {
  it('marks the version it runs and keeps its tables beside the data, not in it', async () => {
    const home = homeOf();
    const tables = await tablesOf(Schema.String);
    expect(run(home, '0.0.1', false, tables)).toEqual({
      previous: null,
      setAside: [],
    });
    expect(readFileSync(join(home.folder, 'version'), 'utf8').trim()).toBe(
      '0.0.1',
    );
    expect(
      readFileSync(join(home.folder, 'tables', '0.0.1.json'), 'utf8'),
    ).toBe(tables);
    expect(readdirSync(home.data).sort()).toEqual([
      'files',
      'plugin.db',
      'plugin.db-wal',
    ]);
  });

  it('sets the database of the Release before it aside when fresh, keeps its files, and deletes nothing', () => {
    const home = homeOf();
    run(home, '0.0.1', false, '[]');
    expect(run(home, '0.0.2', true)).toEqual({
      previous: '0.0.1',
      setAside: ['plugin.0.0.1.db', 'plugin.0.0.1.db-wal'],
    });
    expect(readdirSync(home.data).sort()).toEqual([
      'files',
      'plugin.0.0.1.db',
      'plugin.0.0.1.db-wal',
    ]);
    expect(readFileSync(join(home.data, 'plugin.0.0.1.db'), 'utf8')).toBe(
      'rows',
    );
    expect(readFileSync(join(home.data, 'files', 'photo.png'), 'utf8')).toBe(
      'photo',
    );
    expect(existsSync(join(home.folder, 'tables.0.0.1', '0.0.1.json'))).toBe(
      true,
    );
    expect(existsSync(join(home.folder, 'tables'))).toBe(false);
  });

  it('sets aside every side of the database, the journal too', () => {
    const home = homeOf();
    writeFileSync(join(home.data, 'plugin.db-shm'), 'shm');
    writeFileSync(join(home.data, 'plugin.db-journal'), 'journal');
    run(home, '0.0.1', false);
    expect(run(home, '0.0.2', true).setAside).toEqual([
      'plugin.0.0.1.db',
      'plugin.0.0.1.db-wal',
      'plugin.0.0.1.db-shm',
      'plugin.0.0.1.db-journal',
    ]);
  });

  it('calls a database with no version before it earlier', () => {
    const home = homeOf();
    expect(run(home, '0.0.2', true).setAside).toEqual([
      'plugin.earlier.db',
      'plugin.earlier.db-wal',
    ]);
  });

  it('sets nothing aside once it has run here, so a restart keeps its new data', () => {
    const home = homeOf();
    run(home, '0.0.1', false);
    run(home, '0.0.2', true);
    writeFileSync(join(home.data, 'plugin.db'), 'new rows');
    expect(run(home, '0.0.2', true).setAside).toEqual([]);
    expect(readFileSync(join(home.data, 'plugin.db'), 'utf8')).toBe('new rows');
  });

  it('never moves onto a database set aside before', () => {
    const home = homeOf();
    writeFileSync(join(home.data, 'plugin.0.0.1.db'), 'older');
    run(home, '0.0.1', false);
    expect(run(home, '0.0.2', true).setAside).toEqual([
      'plugin.0.0.1-2.db',
      'plugin.0.0.1-2.db-wal',
    ]);
    expect(readFileSync(join(home.data, 'plugin.0.0.1.db'), 'utf8')).toBe(
      'older',
    );
  });

  it('keeps the database of a Release that is not fresh', () => {
    const home = homeOf();
    run(home, '0.0.1', false);
    expect(run(home, '0.0.2', false).setAside).toEqual([]);
    expect(readFileSync(join(home.data, 'plugin.db'), 'utf8')).toBe('rows');
  });
});

describe('checking a Release against the tables kept here', () => {
  it('finds nothing to break where nothing ran before', async () => {
    const home = homeOf();
    expect(checked(home, await tablesOf(Schema.String))).toEqual({
      last: null,
      breaks: [],
    });
  });

  it('finds nothing to break when the tables stay the same', async () => {
    const home = homeOf();
    const tables = await tablesOf(Schema.String);
    run(home, '0.0.1', false, tables);
    expect(checked(home, tables)).toEqual({ last: '0.0.1', breaks: [] });
  });

  it('says what breaks when a Release cannot read the tables kept', async () => {
    const home = homeOf();
    run(home, '0.0.1', false, await tablesOf(Schema.String));
    const { last, breaks } = checked(home, await tablesOf(Schema.Finite));
    expect(last).toBe('0.0.1');
    expect(breaks.length).toBeGreaterThan(0);
    expect(breaks.every((line) => line.startsWith('table rows'))).toBe(true);
  });

  it('starts the check over once the tables were set aside', async () => {
    const home = homeOf();
    run(home, '0.0.1', false, await tablesOf(Schema.String));
    const retyped = await tablesOf(Schema.Finite);
    run(home, '0.0.2', true, retyped);
    expect(checked(home, retyped)).toEqual({ last: '0.0.2', breaks: [] });
  });

  it('counts tables it cannot read as a break, never as no change', () => {
    const home = homeOf();
    run(home, '0.0.1', false, '[]');
    expect(checked(home, 'not json').breaks).toHaveLength(1);
  });
});
