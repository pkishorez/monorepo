import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';

export class LauncherUnreachable extends Data.TaggedError(
  'LauncherUnreachable',
)<{}> {}

export class Launcher extends Context.Service<
  Launcher,
  {
    readonly about: Effect.Effect<CheckedAbout, LauncherUnreachable>;
    readonly checkWithCloud: Effect.Effect<void, LauncherUnreachable>;
  }
>()('Server/service/Launcher') {}
