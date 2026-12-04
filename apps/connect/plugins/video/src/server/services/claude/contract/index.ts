import { Context, type Effect } from 'effect';
import { type EdgeFailed, Missing } from '../../programs/contract/index.ts';

export class Claude extends Context.Service<
  Claude,
  {
    readonly ask: (prompt: string) => Effect.Effect<string, EdgeFailed>;
    readonly ready: Effect.Effect<void, Missing>;
  }
>()('Video/server/Claude') {
  static readonly missing = new Missing({
    message: 'Claude Code is not installed on this computer.',
    instruction:
      'Install Claude Code with `npm install -g @anthropic-ai/claude-code`, run `claude` once to sign in, then retry.',
    command: 'npm install -g @anthropic-ai/claude-code',
  });
}
