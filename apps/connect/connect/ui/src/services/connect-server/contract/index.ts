import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class ConnectServerUnreachable extends Data.TaggedError(
  'ConnectServerUnreachable',
)<{}> {}

export class ConnectServer extends Context.Service<
  ConnectServer,
  { readonly about: Effect.Effect<About, ConnectServerUnreachable> }
>()('App/service/ConnectServer') {}

export interface About {
  readonly name: string;
  readonly version: string;
  readonly description: string;
}
