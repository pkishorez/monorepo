import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class CloudRefused extends Data.TaggedError('CloudRefused')<{
  readonly message: string;
}> {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly about: Effect.Effect<CheckedAbout, CloudUnreachable>;
    readonly updateComputer: (
      computer: ComputerSaid,
    ) => Effect.Effect<void, CloudUnreachable | CloudRefused>;
    readonly wantedApps: (
      computerId: string,
    ) => Effect.Effect<
      ReadonlyArray<WantedApp>,
      CloudUnreachable | CloudRefused
    >;
  }
>()('Server/service/Cloud') {}

export type StatusSaid =
  | { readonly _tag: 'Online'; readonly address: string }
  | { readonly _tag: 'Offline'; readonly why: string };

export interface ComputerSaid {
  readonly computerId: string;
  readonly name: string;
  readonly connectVersion: string;
  readonly status: StatusSaid;
}

export type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';
