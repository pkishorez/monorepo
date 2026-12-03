import * as AntigravityReal from '@kestack/ai-toolkit/harness/antigravity/real';
import * as ClaudeReal from '@kestack/ai-toolkit/harness/claude/real';
import * as CodexReal from '@kestack/ai-toolkit/harness/codex/real';
import { Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { CodePlugin } from '../plugin.ts';
import { serveCode } from './serve.ts';
import { DiskReal } from './services/disk/real/index.ts';
import { GitReal } from './services/git/real/index.ts';

export default Plugin.server(
  CodePlugin,
  serveCode(
    Layer.mergeAll(
      ClaudeReal.layer(),
      CodexReal.layer(),
      AntigravityReal.layer(),
      DiskReal,
      GitReal,
    ),
  ),
);
