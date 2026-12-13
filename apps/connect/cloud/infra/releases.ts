import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import { isLocalName } from '@kestack/connect-protocol/package';
import {
  ReleaseList,
  ReleaseListJson,
} from '@kestack/connect-protocol/releases';
import type { Plugin } from 'vite';

const MODULE = 'virtual:connect/releases';

const RESOLVED = `\0${MODULE}`;

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const NOTE = 'Built from this folder as you change it.';

const Package = Schema.fromJsonString(
  Schema.Struct({ description: Schema.optional(Schema.String) }),
);

const titleOf = (name: string) =>
  `${name.slice(0, 1).toUpperCase()}${name.slice(1)}`;

const fromFolders = (): ReleaseList =>
  Schema.decodeUnknownSync(ReleaseList)(
    readdirSync(PLUGINS, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() &&
          !isLocalName(entry.name) &&
          existsSync(join(PLUGINS, entry.name, 'package.json')),
      )
      .map(({ name }) => {
        const path = join(PLUGINS, name);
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
    return `export default ${JSON.stringify(command === 'serve' ? fromFolders() : [])};\n`;
  },
});
