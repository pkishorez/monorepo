import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  CheckIn,
  CheckInAnswer,
} from '@kestack/connect-contracts/cloud-server/for-launcher';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class LauncherTooOld extends Data.TaggedError('LauncherTooOld')<{
  readonly message: string;
}> {}

export class SignInRefused extends Data.TaggedError('SignInRefused')<{}> {
  override readonly message = 'Connect did not accept the sign-in';
}

export class CloudRefused extends Data.TaggedError('CloudRefused')<{
  readonly message: string;
}> {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly check: Effect.Effect<string, CloudUnreachable | LauncherTooOld>;
    readonly checkIn: (
      said: CheckIn,
    ) => Effect.Effect<
      CheckInAnswer,
      CloudUnreachable | SignInRefused | CloudRefused
    >;
  }
>()('Launcher/service/Cloud') {}

export type { CheckIn, CheckInAnswer };
