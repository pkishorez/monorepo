import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  AppOnComputer,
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
    readonly updateApp: (app: string) => Changed;
    readonly addApp: (which: {
      readonly app: string;
      readonly runOn: string | null;
    }) => Changed;
    readonly removeApp: (app: string) => Effect.Effect<void, CloudUnreachable>;
    readonly setApp: (which: {
      readonly computerId: string;
      readonly app: string;
      readonly state: AppOnComputer['state'];
    }) => Changed;
    readonly stopComputer: (computerId: string) => Changed;
    readonly startComputer: (computerId: string) => Changed;
    readonly removeComputer: (computerId: string) => Changed;
  }
>()('CloudUi/service/Cloud') {}

export type { Computer, Releases };
