import { Context } from 'effect';
import type { Effect } from 'effect';

export class Computer extends Context.Service<
  Computer,
  {
    readonly current: Effect.Effect<{
      readonly id: string;
      readonly name: string;
    }>;
    readonly forget: Effect.Effect<void>;
  }
>()('Launcher/service/Computer') {}
