import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import {
  SESSIONS_PATH,
  SessionKind,
  protocolTo,
} from '../../contract/index.ts';

export const KabukiSessionSummary = Schema.Struct({
  name: Schema.String,
  app: Schema.String,
  kind: SessionKind,
  isOnFakes: Schema.Boolean,
  environment: Schema.String,
  url: Schema.String,
  origin: Schema.NullOr(Schema.String),
  connectedAt: Schema.Number,
  status: Schema.Literals(['Connected', 'Reconnecting']),
  leftAt: Schema.NullOr(Schema.Number),
});
export type KabukiSessionSummary = typeof KabukiSessionSummary.Type;

export class KabukiSessionNotFound extends Schema.TaggedError<KabukiSessionNotFound>()(
  'KabukiSessionNotFound',
  { name: Schema.String, available: Schema.Array(Schema.String) },
) {}

export const KabukiSessionsRpcs = RpcGroup.make(
  Rpc.make('list', { success: Schema.Array(KabukiSessionSummary) }),
  Rpc.make('watch', {
    success: Schema.Array(KabukiSessionSummary),
    stream: true,
  }),
);

export type KabukiSessionsClient = RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof KabukiSessionsRpcs>,
  RpcClientError.RpcClientError
>;

export const dialSessions = (
  origin: string,
): Effect.Effect<KabukiSessionsClient, never, Scope.Scope> =>
  Effect.flatMap(protocolTo(origin, SESSIONS_PATH), (protocol) =>
    RpcClient.make(KabukiSessionsRpcs).pipe(
      Effect.provideService(RpcClient.Protocol, protocol),
    ),
  );
