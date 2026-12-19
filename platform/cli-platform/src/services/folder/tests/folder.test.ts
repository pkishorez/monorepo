import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { emptyPlace } from '../../../tests/fixtures/place.ts';
import { Folder } from '../contract/index.ts';
import type { FolderShape } from '../contract/index.ts';
import { folderLayer, folderPathOf } from '../real/index.ts';

const settings = {
  schema: Schema.Struct({
    name: Schema.String,
    connect: Schema.NullOr(Schema.String),
    note: Schema.optionalKey(Schema.String),
  }),
  default: { name: 'My Mac', connect: null },
};

const using = <A, E>(
  root: string,
  use: (folder: FolderShape) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Folder, use).pipe(Effect.provide(folderLayer(root))),
  );

describe('where the folder is', () => {
  const connect = { app: 'connect', environment: 'pr173', home: '/home/ada' };

  it('is in the standard data folder, one for each environment', () => {
    expect(folderPathOf({ ...connect, dataHome: undefined })).toBe(
      '/home/ada/.local/share/kestack/connect/pr173',
    );
  });

  it('follows XDG_DATA_HOME, unless it is not a whole path', () => {
    expect(folderPathOf({ ...connect, dataHome: '/data' })).toBe(
      '/data/kestack/connect/pr173',
    );
    expect(folderPathOf({ ...connect, dataHome: 'data' })).toContain(
      '/home/ada/',
    );
  });

  it.each(['../else', 'Connect', 'a b', ''])('refuses the name "%s"', (app) => {
    expect(() =>
      folderPathOf({ ...connect, app, dataHome: undefined }),
    ).toThrow('small letters');
  });
});

describe('path', () => {
  it('gives the full path, with the folders above it made, for the User alone', async () => {
    const root = join(emptyPlace(), 'connect');
    const path = await using(root, (folder) => folder.path('logs/connect.log'));
    expect(path).toBe(join(root, 'logs/connect.log'));
    expect(existsSync(join(root, 'logs'))).toBe(true);
    expect(existsSync(path)).toBe(false);
    expect(statSync(root).mode & 0o777).toBe(0o700);
  });

  it.each(['../other', '/etc/hosts', 'a/../../b'])(
    'refuses to leave the folder by "%s"',
    async (name) => {
      const error = await using(emptyPlace(), (folder) =>
        Effect.flip(folder.path(name)),
      );
      expect(error.message).toContain("outside the app's own folder");
    },
  );
});

describe('json', () => {
  it('gives the defaults until something is set, and writes nothing to read', async () => {
    const root = emptyPlace();
    const value = await using(
      root,
      (folder) => folder.json('settings.json', settings).get,
    );
    expect(value).toEqual({ name: 'My Mac', connect: null });
    expect(readdirSync(root)).toEqual([]);
  });

  it('changes only the keys it is given', async () => {
    const root = emptyPlace();
    const value = await using(root, (folder) => {
      const file = folder.json('settings.json', settings);
      return file
        .set({ name: 'Studio' })
        .pipe(
          Effect.andThen(file.set({ connect: '1.4' })),
          Effect.andThen(file.get),
        );
    });
    expect(value).toEqual({ name: 'Studio', connect: '1.4' });
    expect(readdirSync(root)).toEqual(['settings.json']);
    expect(statSync(join(root, 'settings.json')).mode & 0o777).toBe(0o600);
  });

  it('gives a key added later its default, and keeps one it does not know', async () => {
    const root = emptyPlace();
    const path = join(root, 'settings.json');
    writeFileSync(path, '{"name":"Studio","newer":1}');
    const value = await using(root, (folder) =>
      folder.json('settings.json', settings).set({ connect: '1.4' }),
    );
    expect(value).toEqual({ name: 'Studio', connect: '1.4' });
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      name: 'Studio',
      connect: '1.4',
      newer: 1,
    });
  });

  it.each(['{"name":', '[]', '{"name":7}'])(
    'sets a damaged file aside and starts again: %s',
    async (text) => {
      const root = emptyPlace();
      const path = join(root, 'settings.json');
      writeFileSync(path, text);
      const [read, written] = await using(root, (folder) => {
        const file = folder.json('settings.json', settings);
        return Effect.all([file.get, file.set({ connect: '1.4' })]);
      });
      expect(read).toEqual(settings.default);
      expect(written).toEqual({ name: 'My Mac', connect: '1.4' });
      expect(readFileSync(`${path}.damaged`, 'utf8')).toBe(text);
    },
  );

  it('refuses a value its schema does not take, and keeps what it had', async () => {
    const root = emptyPlace();
    const positive = {
      schema: Schema.Struct({
        size: Schema.Number.check(Schema.isGreaterThan(0)),
      }),
      default: { size: 1 },
    };
    const [error, size] = await using(root, (folder) => {
      const file = folder.json('size.json', positive);
      return Effect.all([Effect.flip(file.set({ size: -1 })), file.get]);
    });
    expect(error._tag).toBe('FolderFailed');
    expect(size).toEqual({ size: 1 });
  });

  it('loses no change made at the same time', async () => {
    const root = emptyPlace();
    const counts = {
      schema: Schema.Record(Schema.String, Schema.Number),
      default: {},
    };
    const value = await using(root, (folder) =>
      Effect.forEach(
        Array.from({ length: 20 }, (_, at) => at),
        (at) => folder.json('counts.json', counts).set({ [`${at}`]: at }),
        { concurrency: 'unbounded' },
      ).pipe(Effect.andThen(folder.json('counts.json', counts).get)),
    );
    expect(Object.keys(value)).toHaveLength(20);
  });
});
