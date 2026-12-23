import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { AppOnComputer } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type { CheckIn as ConnectCheckIn } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { CheckIn as LauncherCheckIn } from '@kestack/connect-contracts/cloud-server/for-launcher';

export class ComputerUnknown extends Data.TaggedError('ComputerUnknown')<{}> {
  override readonly message =
    'This computer is not one of yours. Run npx @kestack/connect on it.';
}

export class ComputerNotStopped extends Data.TaggedError(
  'ComputerNotStopped',
)<{}> {
  override readonly message = 'Stop this computer before you remove it.';
}

export class Computers extends Context.Service<
  Computers,
  {
    readonly launcherCheckedIn: (
      by: SignedIn,
      said: LauncherCheckIn,
    ) => Effect.Effect<ComputerState>;
    readonly connectCheckedIn: (
      by: SignedIn,
      said: ConnectCheckIn,
    ) => Effect.Effect<ComputerApps, ComputerUnknown>;
    readonly list: (userId: string) => Effect.Effect<ReadonlyArray<Computer>>;
    readonly setApp: (
      which: WhichComputer & {
        readonly app: string;
        readonly state: AppOnComputer['state'] | 'Removed';
      },
    ) => Effect.Effect<void, ComputerUnknown>;
    readonly removeApp: (userId: string, app: string) => Effect.Effect<void>;
    readonly stop: (
      which: WhichComputer,
    ) => Effect.Effect<void, ComputerUnknown>;
    readonly start: (
      which: WhichComputer,
    ) => Effect.Effect<void, ComputerUnknown>;
    readonly remove: (
      which: WhichComputer,
    ) => Effect.Effect<void, ComputerUnknown | ComputerNotStopped>;
  }
>()('Cloud/service/Computers') {}

export type ComputerState = 'Running' | 'Stopped' | 'Removed';

export interface SignedIn {
  readonly userId: string;
  readonly signInId: string;
}

export interface WhichComputer {
  readonly userId: string;
  readonly computerId: string;
}

export interface ComputerApps {
  readonly state: ComputerState;
  readonly apps: ReadonlyArray<AppOnComputer>;
}

export interface Computer {
  readonly computerId: string;
  readonly name: string;
  readonly state: Exclude<ComputerState, 'Removed'>;
  readonly lastHeardAt: string;
  readonly launcher: {
    readonly version: string;
    readonly problem: string | null;
  };
  readonly connect: {
    readonly version: string;
    readonly status: ConnectCheckIn['status'];
  } | null;
  readonly apps: ReadonlyArray<AppOnComputer>;
}

export type { AppOnComputer };
