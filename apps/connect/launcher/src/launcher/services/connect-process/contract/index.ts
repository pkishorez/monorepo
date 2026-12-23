import { Context } from 'effect';
import type { Effect, Scope } from 'effect';

export class ConnectProcess extends Context.Service<
  ConnectProcess,
  {
    readonly start: (
      program: ConnectProgram,
    ) => Effect.Effect<RunningConnect, never, Scope.Scope>;
  }
>()('Launcher/service/ConnectProcess') {}

export interface ConnectProgram {
  readonly file: string;
  readonly env: { readonly [name: string]: string };
}

export interface RunningConnect {
  readonly ended: Effect.Effect<string>;
}
