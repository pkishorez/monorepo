import { Context, type Effect } from 'effect';

type Kind = 'bot' | 'session' | 'approval';

export class Ids extends Context.Service<
  Ids,
  { readonly next: (kind: Kind) => Effect.Effect<string> }
>()('Bot/server/Ids') {}

export type { Kind };
