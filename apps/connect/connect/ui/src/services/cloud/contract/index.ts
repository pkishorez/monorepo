import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly computers: Effect.Effect<
      ReadonlyArray<Computer>,
      CloudUnreachable
    >;
  }
>()('App/service/Cloud') {}

export type Status =
  | { readonly _tag: 'Online'; readonly address: string; readonly key: string }
  | { readonly _tag: 'Offline'; readonly why: string };

export interface Computer {
  readonly computerId: string;
  readonly name: string;
  readonly status: Status;
}
