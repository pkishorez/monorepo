import { Context } from 'effect';
import type { Effect } from 'effect';

export class Page extends Context.Service<
  Page,
  { readonly keep: (kept: Kept) => Effect.Effect<void> }
>()('Devtools/service/Page') {}

export interface Kept {
  readonly open: boolean;
  readonly width: number;
  readonly tab: string;
}
