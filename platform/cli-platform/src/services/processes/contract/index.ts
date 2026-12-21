import { Context } from 'effect';
import type { Duration, Effect, Scope } from 'effect';

export class Processes extends Context.Service<Processes, ProcessesShape>()(
  'CliPlatform/service/Processes',
) {}

export interface ProcessesShape {
  readonly host: string;
  readonly freePort: Effect.Effect<number>;
  readonly start: (
    program: NodeProgram,
  ) => Effect.Effect<StartedProgram, never, Scope.Scope>;
}

export interface NodeProgram {
  readonly name: string;
  readonly file: string;
  readonly env: { readonly [name: string]: string };
  readonly passOn: 'everything' | ReadonlyArray<string>;
  readonly stopWithin: Duration.Input;
}

export interface StartedProgram {
  readonly ended: Effect.Effect<string>;
}
