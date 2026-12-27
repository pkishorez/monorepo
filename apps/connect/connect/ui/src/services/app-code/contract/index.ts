import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class AppCodeUnreachable extends Data.TaggedError('AppCodeUnreachable')<{
  readonly message: string;
}> {}

export class AppCode extends Context.Service<
  AppCode,
  {
    readonly get: (app: {
      readonly folder: string;
      readonly name: string;
      readonly ui: { readonly url: string; readonly sha256: string };
    }) => Effect.Effect<Blob, AppCodeUnreachable>;
  }
>()('ConnectUi/service/AppCode') {}
