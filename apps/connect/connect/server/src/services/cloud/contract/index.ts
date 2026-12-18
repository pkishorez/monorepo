import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class CloudUnreachable extends Data.TaggedError(
  'CloudUnreachable',
)<{}> {}

export class Cloud extends Context.Service<
  Cloud,
  { readonly about: Effect.Effect<About, CloudUnreachable> }
>()('Server/service/Cloud') {}

export interface About {
  readonly name: string;
  readonly version: string;
  readonly description: string;
}
