import { Context } from 'effect';
import type { Effect } from 'effect';

/** What the page keeps for the drawer, so it comes back as it was left. */
export class Page extends Context.Service<
  Page,
  { readonly keep: (kept: Kept) => Effect.Effect<void> }
>()('Devtools/service/Page') {}

export interface Kept {
  readonly size: 'min' | 'half' | 'full';
  readonly tab: 'scenes' | 'world' | 'inside' | 'remote';
}
