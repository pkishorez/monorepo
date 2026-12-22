import { Layer } from 'effect';
import { accept } from './http/connect/real/index.ts';
import type { AcceptOptions } from './http/connect/real/index.ts';
import { sessionsTools } from './mcp/sessions/real/index.ts';
import { answered } from './rpc/session/real/index.ts';
import { sessionsRoutes } from './rpc/sessions/real/index.ts';
import type { SessionsOptions } from './rpc/sessions/real/index.ts';

export { kabukiSessionsLayer } from './services/kabuki-sessions/real/index.ts';

export const kabukiRoutes = (options: KabukiRoutesOptions) =>
  Layer.mergeAll(
    accept(options),
    sessionsRoutes(options, answered),
    sessionsTools,
  );

export type KabukiRoutesOptions = SessionsOptions & AcceptOptions;
