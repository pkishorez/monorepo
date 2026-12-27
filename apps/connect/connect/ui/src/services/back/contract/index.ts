import { Context } from 'effect';
import type { Effect } from 'effect';

export class Back extends Context.Service<
  Back,
  { readonly pressed: Effect.Effect<void> }
>()('ConnectUi/service/Back') {}
