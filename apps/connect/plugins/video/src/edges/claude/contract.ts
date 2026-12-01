import { Context, type Effect } from 'effect';
import type { EdgeFailed } from '../failed.ts';

export class Claude extends Context.Service<
  Claude,
  { readonly ask: (prompt: string) => Effect.Effect<string, EdgeFailed> }
>()('Video/server/Claude') {}
