import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class ConnectUiUnreachable extends Data.TaggedError(
  'ConnectUiUnreachable',
)<{}> {}

export class ConnectUi extends Context.Service<
  ConnectUi,
  { readonly about: Effect.Effect<About, ConnectUiUnreachable> }
>()('App/service/ConnectUi') {}

export interface About {
  readonly name: string;
  readonly version: string;
  readonly description: string;
}
