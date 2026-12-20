import { Route, Router } from '@kestack/kabuki/routing';
import type { Metadata } from '@kestack/kabuki/routing/types';

const SITE = 'https://hybrid.kishore.app';

const about = (
  path: string,
  title: string,
  description: string,
): { readonly metadata: Metadata } => ({
  metadata: {
    title: `${title} · Hybrid`,
    description,
    canonical: `${SITE}${path}`,
    openGraph: { title, description, url: `${SITE}${path}`, type: 'website' },
  },
});

export const routes = Router.define(
  {
    Overview: Route.at(
      '/',
      about(
        '/',
        'Overview',
        'One app on the web, phones and the desktop: where it runs, and its updates.',
      ),
    ),
    Haptics: Route.at(
      '/haptics',
      about(
        '/haptics',
        'Haptics',
        'Five patterns you feel, from a light tap to an error, played the same way on every phone.',
      ),
    ),
    Updates: Route.at(
      '/updates',
      about(
        '/updates',
        'Updates',
        'The version this app runs, the files it keeps for offline, and a newer version as it downloads and takes over.',
      ),
    ),
    Auth: Route.at(
      '/auth',
      about(
        '/auth',
        'Auth',
        'Sign in once and every page on the domain is signed in, in a browser, the PWA and the native apps alike.',
      ),
    ),
  },
  {
    metadata: { meta: [{ property: 'og:site_name', content: 'Hybrid' }] },
    notFound: { title: 'Not found · Hybrid', robots: 'noindex' },
  },
);

export type Place = (typeof routes.schema.Type)['_tag'];
