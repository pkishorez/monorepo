import { Context } from 'effect';
import type { Effect } from 'effect';

export class Page extends Context.Service<
  Page,
  { readonly reload: Effect.Effect<void> }
>()('CloudUi/service/Page') {}
