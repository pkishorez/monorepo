import { Router } from '@kestack/kabuki/routing';
import { App } from './app.ts';

export const router = Router.define(App, {
  redirect: {
    '/std-toolkit/std-sync': (r) => r.StdToolkit.Doc({ slug: 'replica' }),
    '/std-toolkit/paced-updates': (r) => r.StdToolkit.Doc({ slug: 'replica' }),
  },
  notFound: { title: 'Not found', robots: 'noindex' },
  scrollRestoration: true,
});

export type Route = typeof router.route.Type;
