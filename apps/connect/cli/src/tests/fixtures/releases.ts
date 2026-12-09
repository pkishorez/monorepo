import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const made: Array<string> = [];

let registry: string | null = null;

export const folder = (prefix = 'kc2-') => {
  const at = mkdtempSync(join(tmpdir(), prefix));
  made.push(at);
  return at;
};

export const cleanUp = () => {
  registry = null;
  for (const at of made.splice(0)) rmSync(at, { recursive: true, force: true });
};

export const registryFolder = () => (registry ??= folder('kc2-registry-'));

const fixture = (name: string) =>
  fileURLToPath(new URL(`./${name}`, import.meta.url));

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

export const packageOf = (
  name: 'echo.mjs' | 'crash.mjs' | 'headers.mjs' | 'failing.mjs' | 'bare.mjs',
  salt = '',
  plugin = 'echo',
  uses?: ReadonlyArray<string> | '*',
) => {
  const server = `${salt}await import(${JSON.stringify(pathToFileURL(fixture(name)).href)});\n`;
  const manifest = JSON.stringify({
    name: plugin,
    about: `Runs the ${name} fixture`,
    mcp: false,
    minConnect: '0.0.0',
    files: { 'server.mjs': sha256(server) },
    ...(uses === undefined ? {} : { uses }),
  });
  const at = join(registryFolder(), plugin);
  mkdirSync(at, { recursive: true });
  writeFileSync(join(at, 'plugin.json'), manifest);
  writeFileSync(join(at, 'server.mjs'), server);
  return {
    hash: sha256(manifest),
    url: pathToFileURL(registryFolder()).href,
    folder: at,
  };
};
