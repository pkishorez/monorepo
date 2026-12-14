import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import {
  PACKAGE_FILE,
  PluginPackageJson,
} from '@kestack/connect-plugin-contract/package';
import { isLocalName } from '@kestack/connect-plugin-contract/shared';
import {
  ReleaseList,
  ReleaseListJson,
} from '@kestack/connect-cloud-contract/releases';
import type { Plugin } from 'vite';

const MODULE = 'virtual:connect/releases';

const RESOLVED = `\0${MODULE}`;

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const NOTE = 'Built from this folder as you change it.';

const Package = Schema.fromJsonString(
  Schema.Struct({ description: Schema.optional(Schema.String) }),
);

const BUILT = join('dist', 'package');

const titleOf = (name: string) =>
  `${name.slice(0, 1).toUpperCase()}${name.slice(1)}`;

export const builtManifestOf = (path: string) =>
  join(path, BUILT, PACKAGE_FILE);

const decodeBuilt = Schema.decodeUnknownOption(PluginPackageJson);

const permissionsOf = (path: string, name: string) => {
  const file = builtManifestOf(path);
  if (!existsSync(file)) return {};
  const built = decodeBuilt(readFileSync(file, 'utf8'));
  return built._tag === 'Some' &&
    built.value.name === name &&
    built.value.permissions !== undefined
    ? { permissions: built.value.permissions }
    : {};
};

export const pluginFoldersIn = (plugins: string): ReadonlyArray<string> =>
  readdirSync(plugins, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !isLocalName(entry.name) &&
        existsSync(join(plugins, entry.name, 'package.json')),
    )
    .map(({ name }) => join(plugins, name));

export const fromFolders = (plugins: string = PLUGINS): ReleaseList =>
  Schema.decodeUnknownSync(ReleaseList)(
    pluginFoldersIn(plugins)
      .map((path) => {
        const name = basename(path);
        const { description } = Schema.decodeUnknownSync(Package)(
          readFileSync(join(path, 'package.json'), 'utf8'),
        );
        return {
          name,
          title: titleOf(name),
          about: description ?? '',
          note: NOTE,
          builtAt: null,
          from: { _tag: 'Folder', path },
          ...permissionsOf(path, name),
        };
      })
      .toSorted((one, other) => one.name.localeCompare(other.name)),
  );

const fromFile = (file: string): ReleaseList => {
  try {
    return Schema.decodeUnknownSync(ReleaseListJson)(
      readFileSync(file, 'utf8'),
    );
  } catch (cause) {
    throw new Error(
      `CONNECT_RELEASES names ${file}, which is not a release list: ${cause instanceof Error ? cause.message : String(cause)}`,
      { cause },
    );
  }
};

export const releases = (): Plugin => ({
  name: 'connect:releases',
  resolveId: (id) => (id === MODULE ? RESOLVED : undefined),
  load(id) {
    if (id !== RESOLVED) return undefined;
    const { command, root } = this.environment.config;
    const named = process.env['CONNECT_RELEASES'];
    if (named !== undefined && named !== '') {
      const file = resolve(root, named);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(fromFile(file))};\n`;
    }
    if (command !== 'serve') return 'export default [];\n';
    for (const path of pluginFoldersIn(PLUGINS))
      this.addWatchFile(builtManifestOf(path));
    return `export default ${JSON.stringify(fromFolders())};\n`;
  },
});
