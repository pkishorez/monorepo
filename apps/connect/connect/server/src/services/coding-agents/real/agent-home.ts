import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentHome, CodingAgents } from '../contract/index.ts';

export const realFolder = (folder: string) => {
  try {
    return realpathSync(folder);
  } catch {
    return folder;
  }
};

const has = (folder: string, name: string) => existsSync(join(folder, name));

const isClaude = (folder: string) =>
  has(folder, '.claude.json') ||
  (has(folder, 'projects') && has(folder, 'history.jsonl'));

const isCodex = (folder: string) =>
  ['sessions', 'installation_id', 'version.json'].some((name) =>
    has(folder, name),
  )
    ? has(folder, 'auth.json') || has(folder, 'config.toml')
    : has(folder, 'auth.json') && has(folder, 'tmp');

export const agentHomeAt = (
  folder: string,
  usual: CodingAgents['Service']['homes'],
): AgentHome | null => {
  const home = realFolder(folder);
  if (home === usual.Claude) return { kind: 'Claude', home };
  if (home === usual.Codex) return { kind: 'Codex', home };
  if (home === realFolder(homedir())) return null;
  if (isClaude(home)) return { kind: 'Claude', home };
  if (isCodex(home)) return { kind: 'Codex', home };
  return null;
};
