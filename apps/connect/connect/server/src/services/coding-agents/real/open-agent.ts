import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { Effect } from 'effect';
import type { Scope } from 'effect';
import { makeAgent } from '@kestack/ai-toolkit/agent';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { makeCodex } from '@kestack/ai-toolkit/harness/codex/real';
import type { AgentHome } from '../contract/index.ts';

export const programIn = (path: string, name: string) =>
  path
    .split(delimiter)
    .filter((folder) => folder !== '')
    .map((folder) => join(folder, name))
    .find((file) => existsSync(file));

export const openAgent = (
  { kind, home }: AgentHome,
  { path, usualHome }: { readonly path: string; readonly usualHome: string },
): Effect.Effect<AgentService, never, Scope.Scope> => {
  switch (kind) {
    case 'Claude':
      return Effect.flatMap(
        makeClaude({
          env: { PATH: path, CLAUDE_CONFIG_DIR: undefined },
          ...(home === usualHome ? {} : { home }),
        }),
        makeAgent,
      );
    case 'Codex':
      return Effect.flatMap(
        makeCodex({
          command: programIn(path, 'codex') ?? 'codex',
          env: { PATH: path, CODEX_HOME: undefined },
          ...(home === usualHome ? {} : { home }),
        }),
        makeAgent,
      );
  }
};
