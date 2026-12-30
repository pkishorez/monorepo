import { Context, Schema } from 'effect';
import type { Effect } from 'effect';
import type { Release } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';

export class CloudUnreachable extends Schema.TaggedError<CloudUnreachable>()(
  'CloudUnreachable',
  { message: Schema.String },
) {}

export class CloudRefused extends Schema.TaggedError<CloudRefused>()(
  'CloudRefused',
  { message: Schema.String },
) {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly release: Effect.Effect<Release, CloudRefused | CloudUnreachable>;
    readonly update: Effect.Effect<void, CloudRefused | CloudUnreachable>;
    readonly askForConnectUi: (
      body: string,
    ) => Effect.Effect<string, CloudRefused | CloudUnreachable>;
  }
>()('CloudUi/service/Cloud') {}
