import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  Computer,
  Releases,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class CloudRefused extends Data.TaggedError('CloudRefused')<{
  readonly message: string;
}> {}

type Changed = Effect.Effect<void, CloudRefused | CloudUnreachable>;

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly computers: Effect.Effect<
      ReadonlyArray<Computer>,
      CloudUnreachable
    >;
    readonly releases: Effect.Effect<Releases, CloudUnreachable>;
    readonly update: Effect.Effect<void, CloudUnreachable>;
    readonly setApp: (which: {
      readonly computerId: string;
      readonly app: string;
      readonly on: boolean;
    }) => Changed;
    readonly stopComputer: (computerId: string) => Changed;
    readonly startComputer: (computerId: string) => Changed;
    readonly removeComputer: (computerId: string) => Changed;
  }
>()('App/service/Cloud') {}

export type { Computer, Releases };
