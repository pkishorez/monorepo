import { Router } from '@kestack/kabuki/routing';
import { App } from './app.ts';

export const router = Router.define(App, {
  notFound: { title: 'Not found', robots: 'noindex' },
  scrollRestoration: true,
});

export type Route = typeof router.route.Type;
