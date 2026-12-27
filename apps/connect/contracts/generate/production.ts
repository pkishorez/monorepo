import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  NUMBERS_FILE,
  parseNumbers,
  parseRevisions,
  parseSnapshots,
  revisionsFile,
  SNAPSHOT_FILE,
} from './checkout.ts';
import type { Shipped } from './schema.ts';

export const PRODUCTION_TAG = 'connect-prod';
export const CONTRACTS_GIT_PATH = 'apps/connect/contracts';

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

const git = (cwd: string, ...args: readonly string[]): string | null => {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
      timeout: 30_000,
    });
  } catch {
    return null;
  }
};

export const fetchProductionTag = (cwd: string = REPO_ROOT): boolean => {
  const ref = `refs/tags/${PRODUCTION_TAG}`;
  return git(cwd, 'fetch', '--quiet', 'origin', `+${ref}:${ref}`) !== null;
};

export const readProduction = (cwd: string = REPO_ROOT): Shipped | null => {
  const commit = `${PRODUCTION_TAG}^{commit}`;
  if (git(cwd, 'rev-parse', '--verify', '--quiet', commit) === null)
    return null;
  const read = (file: string) => {
    const path = `${CONTRACTS_GIT_PATH}/${file}`;
    const text = git(cwd, 'show', `${PRODUCTION_TAG}:${path}`);
    if (text === null)
      throw new Error(
        `The Git tag ${PRODUCTION_TAG} exists, but ${path} is not in it`,
      );
    return text;
  };
  return {
    contracts: Object.fromEntries(
      Object.entries(parseSnapshots(read(SNAPSHOT_FILE))).map(
        ([name, snapshot]) => [
          name,
          { ...snapshot, revisions: parseRevisions(read(revisionsFile(name))) },
        ],
      ),
    ),
    numbers: parseNumbers(read(NUMBERS_FILE)),
  };
};
