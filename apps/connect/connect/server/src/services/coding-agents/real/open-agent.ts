import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { Effect } from 'effect';
import type { Scope } from 'effect';
import { makeAgent } from '@kestack/ai-toolkit/agent';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import { makeAntigravity } from '@kestack/ai-toolkit/harness/antigravity/real';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { makeCodex } from '@kestack/ai-toolkit/harness/codex/real';
import type { AgentHome } from '../contract/index.ts';

export interface Place {
  readonly path: string;
  readonly usualHome: string;
}

export const programIn = (path: string, name: string) =>
  path
    .split(delimiter)
    .filter((folder) => folder !== '')
    .map((folder) => join(folder, name))
    .find((file) => existsSync(file));

const ownHome = (home: string, { usualHome }: Place) =>
  home === usualHome ? {} : { home };

export const openClaude = (home: string, place: Place) =>
  makeClaude({
    env: { PATH: place.path, CLAUDE_CONFIG_DIR: undefined },
    ...ownHome(home, place),
  });

export const openCodex = (home: string, place: Place) =>
  makeCodex({
    command: programIn(place.path, 'codex') ?? 'codex',
    env: { PATH: place.path, CODEX_HOME: undefined },
    ...ownHome(home, place),
  });

export const openAntigravity = (home: string, place: Place) =>
  makeAntigravity({
    binary: programIn(place.path, 'agy') ?? 'agy',
    ...ownHome(home, place),
  });

export const openAgent = (
  { kind, home }: AgentHome,
  place: Place,
): Effect.Effect<AgentService, never, Scope.Scope> => {
  switch (kind) {
    case 'Claude':
      return Effect.flatMap(openClaude(home, place), makeAgent);
    case 'Codex':
      return Effect.flatMap(openCodex(home, place), makeAgent);
    case 'Antigravity':
      return Effect.flatMap(openAntigravity(home, place), makeAgent);
  }
};
