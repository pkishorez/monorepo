import { Context } from 'effect';
import type { Effect } from 'effect';
import type { Kept } from '../../../actor-overlay/shared/index.ts';

export class Page extends Context.Service<
  Page,
  { readonly keep: (kept: Kept) => Effect.Effect<void> }
>()('Devtools/service/Page') {}
