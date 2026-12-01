import * as AntigravityReal from '@kestack/ai-toolkit/harness/antigravity/real';
import * as ClaudeReal from '@kestack/ai-toolkit/harness/claude/real';
import * as CodexReal from '@kestack/ai-toolkit/harness/codex/real';
import { Layer } from 'effect';
import { realDisk } from './disk/real.ts';
import { realGit } from './git/real.ts';

export const realEdges = Layer.mergeAll(
  ClaudeReal.layer(),
  CodexReal.layer(),
  AntigravityReal.layer(),
  realDisk,
  realGit,
);
