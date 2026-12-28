export { make as middleware } from './middleware/index.ts';

export { onExit } from './transport/on-exit/index.ts';
export { ReopenWhen } from './transport/reopen/index.ts';

export type { ExitObserver } from './transport/on-exit/index.ts';
export type {
  ClientImpl as MiddlewareClient,
  Middleware,
  ServerImpl as MiddlewareServer,
  ServerOptions as MiddlewareServerOptions,
  Tag as MiddlewareTag,
} from './middleware/index.ts';
