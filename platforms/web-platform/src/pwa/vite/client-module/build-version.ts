import { execFileSync } from 'node:child_process';
import type { ResolvedPwaConfig } from '../../contract/config/index.js';

export interface BuildVersion {
  readonly commit: string | null;
  readonly builtAt: string;
}

const git = (root: string, args: ReadonlyArray<string>): string | null => {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
};

const gitCommit = (root: string): string | null => {
  const sha = git(root, ['rev-parse', '--short', 'HEAD']);
  if (!sha) return null;
  const changes = git(root, ['status', '--porcelain', '--untracked-files=no']);
  return changes ? `${sha}-dirty` : sha;
};

export const resolveBuildVersion = (
  config: ResolvedPwaConfig,
  root: string,
  now: Date = new Date(),
): BuildVersion => ({
  commit: config.version.commit ?? gitCommit(root),
  builtAt: config.version.builtAt ?? now.toISOString(),
});
