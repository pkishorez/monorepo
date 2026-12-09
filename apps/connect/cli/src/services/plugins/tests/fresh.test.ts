import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, folder } from '../../../tests/fixtures/versions.js';
import { begin } from '../real/fresh.js';

afterEach(cleanUp);

const OLD = 'a'.repeat(64);
const NEW = 'b'.repeat(64);

const pluginFolder = () => {
  const plugin = join(folder(), 'plugins', 'notes--0a1b2c3d4e');
  const data = join(plugin, 'data');
  mkdirSync(join(data, 'assets'), { recursive: true });
  writeFileSync(join(data, 'plugin.db'), 'rows');
  writeFileSync(join(data, 'plugin.db-wal'), 'wal');
  writeFileSync(join(data, 'assets', 'photo.png'), 'photo');
  return { plugin, data };
};

const run = (data: string, hash: string, fresh: boolean) =>
  Effect.runSync(begin({ data, hash, fresh }));

describe('a fresh Version on a Computer', () => {
  it('sets the database of the Version before it aside, keeps its Assets, and deletes nothing', () => {
    const { plugin, data } = pluginFolder();
    expect(run(data, OLD, false)).toEqual({ previous: null, setAside: [] });
    expect(run(data, NEW, true)).toEqual({
      previous: OLD,
      setAside: ['plugin.aaaaaaaaaaaa.db', 'plugin.aaaaaaaaaaaa.db-wal'],
    });
    expect(readdirSync(data).sort()).toEqual([
      'assets',
      'plugin.aaaaaaaaaaaa.db',
      'plugin.aaaaaaaaaaaa.db-wal',
    ]);
    expect(readFileSync(join(data, 'plugin.aaaaaaaaaaaa.db'), 'utf8')).toBe(
      'rows',
    );
    expect(readFileSync(join(data, 'assets', 'photo.png'), 'utf8')).toBe(
      'photo',
    );
    expect(readFileSync(join(plugin, 'version'), 'utf8').trim()).toBe(NEW);
  });

  it('sets nothing aside once it has run here, so a restart keeps its new data', () => {
    const { data } = pluginFolder();
    run(data, OLD, false);
    run(data, NEW, true);
    writeFileSync(join(data, 'plugin.db'), 'new rows');
    expect(run(data, NEW, true).setAside).toEqual([]);
    expect(readFileSync(join(data, 'plugin.db'), 'utf8')).toBe('new rows');
  });

  it('never moves onto a database set aside before', () => {
    const { data } = pluginFolder();
    writeFileSync(join(data, 'plugin.aaaaaaaaaaaa.db'), 'older');
    run(data, OLD, false);
    expect(run(data, NEW, true).setAside).toEqual([
      'plugin.aaaaaaaaaaaa-2.db',
      'plugin.aaaaaaaaaaaa-2.db-wal',
    ]);
    expect(readFileSync(join(data, 'plugin.aaaaaaaaaaaa.db'), 'utf8')).toBe(
      'older',
    );
  });

  it('keeps the database of a Version that is not fresh', () => {
    const { data } = pluginFolder();
    run(data, OLD, false);
    expect(run(data, NEW, false).setAside).toEqual([]);
    expect(readFileSync(join(data, 'plugin.db'), 'utf8')).toBe('rows');
  });
});
