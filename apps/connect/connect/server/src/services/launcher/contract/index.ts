import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class LauncherUnreachable extends Data.TaggedError(
  'LauncherUnreachable',
)<{}> {}

export class Launcher extends Context.Service<
  Launcher,
  { readonly about: Effect.Effect<About, LauncherUnreachable> }
>()('Server/service/Launcher') {}

export interface About {
  readonly name: string;
  readonly version: string;
  readonly description: string;
}
