import { Context } from 'effect';
import type { Effect } from 'effect';

export class Secrets extends Context.Service<Secrets, SecretsCalls>()(
  'Workbench/server/Secrets',
) {}

export interface SecretsCalls {
  readonly keep: (project: string, values: Values) => Effect.Effect<void>;
  readonly read: (project: string) => Effect.Effect<Values>;
}

export type Values = Readonly<Record<string, string>>;
