// oxlint-disable-next-line typescript/triple-slash-reference -- a deployment type-checks this file too, so it carries the declaration of the module Kabuki Start writes
/// <reference path="./virtual.d.ts" />
import pages from 'virtual:kabuki-start/worker';
import { makeAuthWorker } from '../service/index.ts';
import type { AuthWorker, AuthWorkerConfig } from '../service/index.ts';

/*
 * `@kestack/auth-toolkit/worker` read from source: the Auth Worker paired
 * with its pages, which the deployment's Vite serves with `pages()` from
 * `./vite.ts`, their scripts and styles included, so no asset is embedded.
 * The built door does the same with the bundled pages and their assets.
 */

export { d1, makeAuthWorker } from '../service/index.ts';
export type {
  AuthWorker,
  AuthWorkerConfig,
  PagesApp,
  PagesContext,
} from '../service/index.ts';

export const authWorker = (config: AuthWorkerConfig): AuthWorker =>
  makeAuthWorker(config, {
    fetch: (request, context) => pages.fetch(request, context),
    assets: {},
  });
