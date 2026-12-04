import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import {
  PACKAGE_FILE,
  type PluginPackage,
  PluginPackageJson,
} from '@kestack/connect-plugin';
import {
  ReleaseLog,
  ReleaseLogJson,
} from '@kestack/connect-plugin/release-log';

export interface Built {
  readonly hash: string;
  readonly pkg: PluginPackage;
}

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const CONNECT_PACKAGE = fileURLToPath(
  new URL('../../cli/package.json', import.meta.url),
);

export const connectVersion = (): string =>
  Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
  )(readFileSync(CONNECT_PACKAGE, 'utf8')).version;

export const logFile = (name: string) => join(PLUGINS, name, 'releases.json');

export const packageFile = (name: string) =>
  join(PLUGINS, name, 'dist', 'package', PACKAGE_FILE);

export const plugins = (): ReadonlyArray<string> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS).filter((name) => existsSync(logFile(name)))
    : [];

export const readLog = (name: string): ReleaseLog | null => {
  if (!existsSync(logFile(name))) return null;
  try {
    return Schema.decodeUnknownSync(ReleaseLogJson)(
      readFileSync(logFile(name), 'utf8'),
    );
  } catch (cause) {
    throw new Error(`${logFile(name)} is not a Release Log: ${String(cause)}`);
  }
};

export const writeLog = (log: ReleaseLog) =>
  writeFileSync(
    logFile(log.name),
    `${JSON.stringify(Schema.encodeSync(ReleaseLog)(log), null, 2)}\n`,
  );

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export const build = (
  name: string,
  minConnect: string | null = null,
): Built => {
  const { NODE_OPTIONS: _, TSX_TSCONFIG_PATH: __, ...env } = process.env;
  execFileSync(
    'pnpm',
    [
      '--dir',
      join(PLUGINS, name),
      'run',
      'build',
      ...(minConnect === null ? [] : ['--min-connect', minConnect]),
    ],
    { stdio: ['ignore', 'ignore', 'inherit'], env },
  );
  const file = packageFile(name);
  if (!existsSync(file))
    throw new Error(`Building the ${name} Plugin made no ${file}`);
  return {
    hash: sha256(file),
    pkg: Schema.decodeUnknownSync(PluginPackageJson)(
      readFileSync(file, 'utf8'),
    ),
  };
};
