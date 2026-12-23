import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class AppCodeUnreachable extends Data.TaggedError('AppCodeUnreachable')<{
  readonly message: string;
}> {}

export class AppCode extends Context.Service<
  AppCode,
  {
    readonly get: (which: {
      readonly id: string;
      readonly version: string;
    }) => Effect.Effect<Blob, AppCodeUnreachable>;
  }
>()('CloudUi/service/AppCode') {}
