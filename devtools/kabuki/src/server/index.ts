import { Layer } from 'effect';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { accept, dial } from './http/connect/real/index.ts';
import type { AcceptOptions, TabOptions } from './http/connect/real/index.ts';
import { sessionsTools } from './mcp/sessions/real/index.ts';
import { answered } from './rpc/session/real/index.ts';
import { sessionsRoutes } from './rpc/sessions/real/index.ts';
import type { SessionsOptions } from './rpc/sessions/real/index.ts';
import { registryLayer } from './services/registry/real/index.ts';

export const kabukiRoutes = (options: KabukiRoutesOptions) =>
  Layer.mergeAll(
    accept(options),
    sessionsRoutes(options, answered),
    sessionsTools,
  ).pipe(Layer.provide(registryLayer));

export const tab = (app: AppRuntime, options: TabOptions) =>
  dial(app, options).pipe(Layer.provide(answered));

export { embeddedIn } from './http/connect/contract/index.ts';

export type KabukiRoutesOptions = SessionsOptions & AcceptOptions;
export type { TabOptions };
