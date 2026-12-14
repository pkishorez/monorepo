import { Context, Data, type Effect, type Redacted } from 'effect';
import type { KeyInfo, KeyName } from '@kestack/connect-plugin-contract/shared';

export class SecretsFailed extends Data.TaggedError('SecretsFailed')<{
  readonly message: string;
}> {}

export class Secrets extends Context.Service<
  Secrets,
  {
    readonly get: (
      name: KeyName,
    ) => Effect.Effect<Redacted.Redacted<string> | null, SecretsFailed>;
    readonly set: (
      name: KeyName,
      value: Redacted.Redacted<string>,
    ) => Effect.Effect<KeyInfo, SecretsFailed>;
    readonly remove: (name: KeyName) => Effect.Effect<void, SecretsFailed>;
    readonly list: Effect.Effect<ReadonlyArray<KeyInfo>, SecretsFailed>;
  }
>()('Cli/service/Secrets') {}

export type { KeyInfo, KeyName };
