import type { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import type { Claude } from '@kestack/ai-toolkit/harness/claude';
import type { Codex } from '@kestack/ai-toolkit/harness/codex';
import type { Disk } from './disk/contract.ts';
import type { Git } from './git/contract.ts';

export type Edges = Claude | Codex | Antigravity | Disk | Git;

export const COMMANDS = {
  claude: 'claude',
  codex: 'codex',
  antigravity: 'agy',
} as const;
