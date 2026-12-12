export { make as middleware } from './middleware/index.ts';

export { onExit } from './transport/on-exit/index.ts';

export type { ExitObserver } from './transport/on-exit/index.ts';
export type {
  ClientImpl as MiddlewareClient,
  Middleware,
  ServerImpl as MiddlewareServer,
  ServerOptions as MiddlewareServerOptions,
} from './middleware/index.ts';
