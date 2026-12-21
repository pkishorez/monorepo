import { Context } from 'effect';
import type { Effect } from 'effect';
import type { HttpServerRequest, HttpServerResponse } from 'effect/http';

export class Forwarding extends Context.Service<
  Forwarding,
  {
    readonly forward: (
      request: HttpServerRequest.HttpServerRequest,
      to: ForwardedTo,
    ) => Effect.Effect<HttpServerResponse.HttpServerResponse>;
  }
>()('Server/service/Forwarding') {}

export interface ForwardedTo {
  readonly host: string;
  readonly port: number;
  readonly path: string;
  readonly prefix: string;
}
