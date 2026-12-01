import { Context, Data, type Effect, type Scope } from 'effect';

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
>()('Connect/service/Server') {}

export type Route =
  | { readonly port: number; readonly token: string }
  | 'starting';
export interface ServerOptions {
  readonly port: number;
  readonly origins: ReadonlyArray<string>;
  readonly keys: () => ReadonlyArray<string>;
  readonly computer: () => string;
  readonly self: () => string;
  readonly route: (
    plugin: string,
    instance: string,
    hash: string | null,
  ) => Route | null;
}
