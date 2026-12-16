import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { builtManifestOf, fromFolders } from '../releases.ts';

const made: Array<string> = [];

afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true });
});

const pluginsFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), 'connect-releases-'));
  made.push(folder);
  return folder;
};

const plugin = (
  plugins: string,
  name: string,
  built?: Readonly<Record<string, unknown>>,
) => {
  const path = join(plugins, name);
  mkdirSync(path, { recursive: true });
  writeFileSync(
    join(path, 'package.json'),
    JSON.stringify({ name: `@kestack/${name}`, description: `Keeps ${name}` }),
  );
  if (built !== undefined) {
    mkdirSync(join(path, 'dist', 'package'), { recursive: true });
    writeFileSync(
      builtManifestOf(path),
      JSON.stringify({
        name,
        title: name,
        about: `Keeps ${name}`,
        mcp: false,
        contracts: { hostApi: 1 },
        files: {},
        ...built,
      }),
    );
  }
  return path;
};

describe('the release list built from the Plugins folder', () => {
  it('carries the permissions each Plugin’s built plugin.json asks for', () => {
    const plugins = pluginsFolder();
    const permissions = { keys: ['openrouter'], agents: true };
    plugin(plugins, 'explainer', { permissions });
    plugin(plugins, 'notes', {});
    plugin(plugins, 'todos');
    const [explainer, notes, todos] = fromFolders(plugins);
    expect(explainer?.permissions).toEqual(permissions);
    expect(notes).not.toHaveProperty('permissions');
    expect(todos).not.toHaveProperty('permissions');
    expect(todos?.about).toBe('Keeps todos');
  });

  it('trusts no plugin.json that names another Plugin or cannot be read', () => {
    const plugins = pluginsFolder();
    plugin(plugins, 'notes', { name: 'other', permissions: { files: true } });
    const broken = plugin(plugins, 'todos', {});
    writeFileSync(builtManifestOf(broken), '{ not json');
    expect(
      fromFolders(plugins).map((release) => 'permissions' in release),
    ).toEqual([false, false]);
  });

  it('leaves out a Local Plugin', () => {
    const plugins = pluginsFolder();
    plugin(plugins, 'local-notes', { permissions: { files: true } });
    plugin(plugins, 'todos');
    expect(fromFolders(plugins).map(({ name }) => name)).toEqual(['todos']);
  });
});
