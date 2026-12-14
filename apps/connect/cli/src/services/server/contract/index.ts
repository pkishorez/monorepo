import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { LivePlugins } from '@kestack/connect-cloud-contract/live';

export class PortFailed extends Data.TaggedError('PortFailed')<{
  readonly message: string;
}> {}

export class Server extends Context.Service<
  Server,
  {
    readonly listen: (
      options: ServerOptions,
    ) => Effect.Effect<number, PortFailed, Scope.Scope>;
  }
>()('Cli/service/Server') {}

export type Forwarded = (request: Request) => Promise<Response>;

export interface Route {
  readonly folder: string;
  readonly process: { readonly port: number; readonly token: string } | null;
}

export interface ServerOptions {
  readonly port: number;
  readonly keys: () => ReadonlyArray<string>;
  readonly computer: () => string;
  readonly route: (plugin: string) => Route | null;
  readonly restart: (plugin: string) => Effect.Effect<void>;
  readonly live: (plugin: string) => Stream.Stream<LivePlugins>;
  readonly report: Effect.Effect<void>;
  readonly now?: () => number;
}
