import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { Release } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class CloudRefused extends Data.TaggedError('CloudRefused')<{
  readonly message: string;
}> {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly release: Effect.Effect<Release, CloudRefused | CloudUnreachable>;
    readonly update: Effect.Effect<void, CloudRefused | CloudUnreachable>;
    readonly askForConnectUi: (
      body: string,
    ) => Effect.Effect<string, CloudUnreachable>;
  }
>()('CloudUi/service/Cloud') {}
