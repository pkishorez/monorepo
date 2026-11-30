import { Router } from '@kestack/kabuki/routing';
import { App } from './actor.ts';

/*
 * The pages' router, read down from the root page once first used, so a
 * page can import it for its Updates. A URL that names no page draws the
 * root's not-found screen and answers 404.
 */
export const router = Router.define(() => App, {
  notFound: { title: 'Page not found', robots: 'noindex' },
});

export type Route = typeof router.route.Type;
