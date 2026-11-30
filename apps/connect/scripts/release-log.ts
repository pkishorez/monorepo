import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import { ReleaseLog, ReleaseLogJson } from '@kestack/connect/release-log';

export interface Described {
  readonly name: string;
  readonly about: string;
  readonly mcp: boolean;
}

const PLUGINS = fileURLToPath(new URL('../plugins/', import.meta.url));

const CONNECT_PACKAGE = fileURLToPath(
  new URL('../ke-connect/package.json', import.meta.url),
);

const DESCRIBE_FLAG = '--describe';

const Described = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    about: Schema.String,
    mcp: Schema.Boolean,
  }),
);

export const connectVersion = (): string =>
  Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
  )(readFileSync(CONNECT_PACKAGE, 'utf8')).version;

export const logFile = (name: string) => join(PLUGINS, name, 'releases.json');

export const bundleFile = (name: string) =>
  join(PLUGINS, name, 'dist', `${name}.mjs`);

export const plugins = (): ReadonlyArray<string> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS).filter((name) =>
        existsSync(join(PLUGINS, name, 'package.json')),
      )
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

export const build = (name: string): string => {
  const { NODE_OPTIONS: _, TSX_TSCONFIG_PATH: __, ...env } = process.env;
  execFileSync('pnpm', ['--dir', join(PLUGINS, name), 'run', 'build'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env,
  });
  if (!existsSync(bundleFile(name)))
    throw new Error(`Building the ${name} Plugin made no ${bundleFile(name)}`);
  return sha256(bundleFile(name));
};

export const describe = (name: string): Described =>
  Schema.decodeUnknownSync(Described)(
    execFileSync(process.execPath, [bundleFile(name), DESCRIBE_FLAG], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {},
    }),
  );
