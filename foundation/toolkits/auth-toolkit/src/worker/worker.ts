import { makeAuthWorker } from './service/index.ts';
import type { AuthWorker, AuthWorkerConfig } from './service/index.ts';

export { PAGES_API_PATH, d1, makeAuthWorker } from './service/index.ts';
export type {
  AuthWorker,
  AuthWorkerConfig,
  PagesApp,
  PagesContext,
} from './service/index.ts';

/**
 * The Auth Worker as a fetch handler and its better-auth instance.
 *
 * From source, the host serves the built pages: the App Shell for every page
 * path, and its assets. The built door embeds them.
 */
export const authWorker = (config: AuthWorkerConfig): AuthWorker =>
  makeAuthWorker(config);
