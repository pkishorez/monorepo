import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { InstanceStatuses } from '@kestack/connect-plugin';
import type {
  Listing,
  Listings,
  RegistryFile,
  RegistryFileName,
} from '@kestack/connect-registry';
import type {
  NoSuchInstance,
  OfInstance,
  PluginNotAdded,
  PluginNotRemoved,
  PluginSource,
} from '../../../server/rpc/computer/contract/index.js';

export class ComputerApiFailed extends Data.TaggedError('ComputerApiFailed')<{
  readonly message: string;
}> {}

export class Computer extends Context.Service<
  Computer,
  {
    readonly answer: (
      socket: string,
      answers: ComputerAnswers,
    ) => Effect.Effect<void, ComputerApiFailed, Scope.Scope>;
  }
>()('Connect/service/Computer') {}

export interface ComputerAnswers {
  readonly reportNow: Effect.Effect<void>;
  readonly statuses: Stream.Stream<InstanceStatuses>;
  readonly logFile: (
    instance: OfInstance,
  ) => Effect.Effect<string, NoSuchInstance>;
  readonly restart: (
    instance: OfInstance,
  ) => Effect.Effect<void, NoSuchInstance>;
  readonly addPlugin: (
    source: PluginSource,
  ) => Effect.Effect<Listing, PluginNotAdded>;
  readonly removePlugin: (
    name: string,
  ) => Effect.Effect<void, PluginNotRemoved>;
  readonly registry: {
    readonly list: Stream.Stream<Listings>;
    readonly file: (
      hash: string,
      file: RegistryFileName,
    ) => Effect.Effect<RegistryFile | null>;
  };
}
