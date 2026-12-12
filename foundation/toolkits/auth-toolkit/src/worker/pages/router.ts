import { Router } from '@kestack/kabuki/routing';
import { App } from './app.ts';

export const router = Router.define(() => App, {
  notFound: { title: 'Page not found', robots: 'noindex' },
});

export type Route = typeof router.route.Type;
