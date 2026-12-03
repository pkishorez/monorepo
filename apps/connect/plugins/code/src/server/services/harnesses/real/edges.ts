import type { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import type { Claude } from '@kestack/ai-toolkit/harness/claude';
import type { Codex } from '@kestack/ai-toolkit/harness/codex';
import type { Disk } from '../../disk/contract/index.ts';
import type { Git } from '../../git/contract/index.ts';

export type Edges = Claude | Codex | Antigravity | Disk | Git;
