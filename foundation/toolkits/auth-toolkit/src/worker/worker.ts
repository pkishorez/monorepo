// oxlint-disable-next-line typescript/triple-slash-reference -- a deployment type-checks this file too, so it carries the declaration of the module Kabuki Start writes
/// <reference path="./virtual.d.ts" />
import pages from 'virtual:kabuki-start/worker';
import { makeAuthWorker } from './service/index.ts';
import type { AuthWorker, AuthWorkerConfig } from './service/index.ts';

export { d1, makeAuthWorker } from './service/index.ts';
export type {
  AuthWorker,
  AuthWorkerConfig,
  PagesApp,
  PagesContext,
} from './service/index.ts';

/**
 * The Auth Worker with its pages, as a fetch handler and its better-auth
 * instance.
 */
export const authWorker = (config: AuthWorkerConfig): AuthWorker =>
  makeAuthWorker(config, {
    fetch: (request, context) => pages.fetch(request, context),
    assets: {},
  });
