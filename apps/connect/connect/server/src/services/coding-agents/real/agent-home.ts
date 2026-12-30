import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { HomeNotMade } from '../contract/index.ts';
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
  if (home === usual.Antigravity) return { kind: 'Antigravity', home };
  if (home === realFolder(homedir())) return null;
  if (isClaude(home)) return { kind: 'Claude', home };
  if (isCodex(home)) return { kind: 'Codex', home };
  return null;
};

const freeFolder = (usual: string, number: number): string => {
  const folder = `${usual}-${number}`;
  return existsSync(folder) ? freeFolder(usual, number + 1) : folder;
};

export const makeHomeFor = (
  kind: AgentHome['kind'],
  usual: CodingAgents['Service']['homes'],
) =>
  Effect.try({
    try: (): AgentHome => {
      const home = freeFolder(usual[kind], 2);
      mkdirSync(home, { recursive: true });
      return { kind, home };
    },
    catch: () =>
      new HomeNotMade({
        why: 'This Computer could not make a folder for it.',
      }),
  });
