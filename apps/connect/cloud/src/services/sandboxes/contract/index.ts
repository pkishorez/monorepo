import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Theme } from '@kestack/connect-plugin/sandbox-api';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';

export class Sandboxes extends Context.Service<
  Sandboxes,
  {
    readonly token: Effect.Effect<string>;
    readonly opened: (token: string) => Stream.Stream<Opened>;
    readonly theme: Stream.Stream<Seen>;
    readonly copy: (text: string) => Effect.Effect<void>;
    readonly open: (url: string) => Effect.Effect<void>;
  }
>()('Connect/service/Sandboxes') {}

export interface Seen {
  readonly theme: Theme;
  readonly palette: string;
}

export interface Opened {
  readonly host: Port;
  readonly api: Port;
}
