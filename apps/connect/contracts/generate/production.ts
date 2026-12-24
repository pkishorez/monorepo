import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import { Contracts } from './schema.ts';

export const DEFAULT_PRODUCTION_TAG = 'connect-prod';
export const SNAPSHOT_GIT_PATH = 'apps/connect/contracts/contracts.json';

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

export const productionTag = (): string =>
  process.env['CONNECT_PRODUCTION_TAG'] ?? DEFAULT_PRODUCTION_TAG;

const hasRef = (ref: string, cwd: string): boolean => {
  try {
    execFileSync(
      'git',
      ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`],
      {
        cwd,
        stdio: 'ignore',
      },
    );
    return true;
  } catch {
    return false;
  }
};

export const readProductionContracts = (
  ref: string = productionTag(),
  options: { readonly cwd?: string; readonly path?: string } = {},
): Contracts | null => {
  const cwd = options.cwd ?? REPO_ROOT;
  const path = options.path ?? SNAPSHOT_GIT_PATH;
  if (!hasRef(ref, cwd)) return null;
  let text: string;
  try {
    text = execFileSync('git', ['show', `${ref}:${path}`], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (cause) {
    throw new Error(
      `Git tag ${ref} exists, but ${path} could not be read from it`,
      { cause },
    );
  }
  return Schema.decodeUnknownSync(Contracts)(JSON.parse(text));
};
