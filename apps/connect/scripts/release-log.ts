import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Release {
  readonly hash: string;
  readonly line: string;
}

const PLUGINS = fileURLToPath(new URL('../plugins/', import.meta.url));

const HASH = /^[a-f0-9]{64}$/;

export const logFile = (name: string) => join(PLUGINS, name, 'releases.json');

export const bundleFile = (name: string) =>
  join(PLUGINS, name, 'dist', `${name}.mjs`);

export const released = (): ReadonlyArray<string> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS).filter((name) => existsSync(logFile(name)))
    : [];

export const plugins = (): ReadonlyArray<string> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS).filter((name) =>
        existsSync(join(PLUGINS, name, 'package.json')),
      )
    : [];

export const readLog = (name: string): ReadonlyArray<Release> => {
  if (!existsSync(logFile(name))) return [];
  const log: unknown = JSON.parse(readFileSync(logFile(name), 'utf8'));
  const valid =
    Array.isArray(log) &&
    log.every(
      (release) =>
        typeof release === 'object' &&
        release !== null &&
        typeof release.hash === 'string' &&
        HASH.test(release.hash) &&
        typeof release.line === 'string' &&
        release.line.trim() !== '',
    );
  if (!valid) throw new Error(`${logFile(name)} is not a Release Log`);
  return log as ReadonlyArray<Release>;
};

export const writeLog = (name: string, log: ReadonlyArray<Release>) =>
  writeFileSync(logFile(name), `${JSON.stringify(log, null, 2)}\n`);

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export const build = (name: string): string => {
  execFileSync('pnpm', ['--dir', join(PLUGINS, name), 'run', 'build'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (!existsSync(bundleFile(name)))
    throw new Error(`Building the ${name} Plugin made no ${bundleFile(name)}`);
  return sha256(bundleFile(name));
};
