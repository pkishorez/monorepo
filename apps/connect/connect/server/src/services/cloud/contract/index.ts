import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  CheckInAnswer,
  WantedApp,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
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
    readonly checkIn: (
      computer: ComputerSaid,
    ) => Effect.Effect<CheckInAnswer, CloudUnreachable | CloudRefused>;
  }
>()('Server/service/Cloud') {}

export type StatusSaid =
  | { readonly _tag: 'Online'; readonly address: string }
  | {
      readonly _tag: 'Offline';
      readonly why: string;
      readonly isStarting?: boolean;
    };

export interface ComputerSaid {
  readonly computerId: string;
  readonly serverSha256: string;
  readonly status: StatusSaid;
}

export type { WantedApp };
