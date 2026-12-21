import { Context } from 'effect';
import type { Effect } from 'effect';

export class AppKeys extends Context.Service<
  AppKeys,
  {
    readonly pass: (start: AppStart) => Effect.Effect<string>;
    readonly key: (start: AppStart) => Effect.Effect<string>;
    readonly isPass: (start: AppStart, given: string) => Effect.Effect<boolean>;
    readonly startOf: (pass: string) => AppStart | null;
  }
>()('Server/service/AppKeys') {}

export interface AppStart {
  readonly id: string;
  readonly start: number;
}
