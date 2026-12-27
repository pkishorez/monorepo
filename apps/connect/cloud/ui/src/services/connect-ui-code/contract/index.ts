import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class ConnectUiCodeUnreachable extends Data.TaggedError(
  'ConnectUiCodeUnreachable',
)<{ readonly message: string }> {}

export class ConnectUiCode extends Context.Service<
  ConnectUiCode,
  {
    readonly get: (which: {
      readonly folder: string;
      readonly url: string;
      readonly sha256: string;
    }) => Effect.Effect<Blob, ConnectUiCodeUnreachable>;
  }
>()('CloudUi/service/ConnectUiCode') {}
