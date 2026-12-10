import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import {
  PACKAGE_FILE,
  type PluginPackage,
  PluginPackageJson,
} from '@kestack/connect-protocol/package';
import {
  VersionLog,
  VersionLogJson,
  versionLogFromReleaseLog,
} from '@kestack/connect-plugin/version-log';

export interface Built {
  readonly hash: string;
  readonly pkg: PluginPackage;
}

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const CLI_PACKAGE = fileURLToPath(
  new URL('../../cli/package.json', import.meta.url),
);

export const cliVersion = (): string =>
  Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
  )(readFileSync(CLI_PACKAGE, 'utf8')).version;

export const logFile = (name: string) => join(PLUGINS, name, 'versions.json');

const oldLogFile = (name: string) => join(PLUGINS, name, 'releases.json');

export const packageFile = (name: string) =>
  join(PLUGINS, name, 'dist', 'package', PACKAGE_FILE);

export const plugins = (): ReadonlyArray<string> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS).filter(
        (name) => existsSync(logFile(name)) || existsSync(oldLogFile(name)),
      )
    : [];

const decoded = (name: string): VersionLog | null => {
  if (existsSync(logFile(name)))
    return Schema.decodeUnknownSync(VersionLogJson)(
      readFileSync(logFile(name), 'utf8'),
    );
  if (existsSync(oldLogFile(name)))
    return versionLogFromReleaseLog(readFileSync(oldLogFile(name), 'utf8'));
  return null;
};

export const readLog = (name: string): VersionLog | null => {
  try {
    return decoded(name);
  } catch (cause) {
    throw new Error(`${logFile(name)} is not a Version Log: ${String(cause)}`);
  }
};

export const writeLog = (log: VersionLog) => {
  writeFileSync(
    logFile(log.name),
    `${JSON.stringify(Schema.encodeSync(VersionLog)(log), null, 2)}\n`,
  );
  rmSync(oldLogFile(log.name), { force: true });
};

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export const build = (name: string, minCli: string | null = null): Built => {
  const { NODE_OPTIONS: _, TSX_TSCONFIG_PATH: __, ...env } = process.env;
  execFileSync(
    'pnpm',
    [
      '--dir',
      join(PLUGINS, name),
      'run',
      'build',
      ...(minCli === null ? [] : ['--min-cli', minCli]),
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
