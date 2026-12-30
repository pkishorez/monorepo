import { Route, Router } from '@kestack/kabuki/routing';
import type { Metadata } from '@kestack/kabuki/routing/types';

const SITE = 'https://hybrid.kestack.dev';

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
    Color: Route.at(
      '/color',
      about(
        '/color',
        'Color',
        'One thing on a screen stands out. Every color of the design, and everything drawn with it.',
      ),
    ),
    Feedback: Route.at(
      '/feedback',
      about(
        '/feedback',
        'Feedback',
        'How the app answers a finger: what moves, what you feel and what you hear.',
      ),
    ),
    Gestures: Route.at(
      '/gestures',
      about(
        '/gestures',
        'Gestures',
        'What each swipe does and when it acts, with a sidebar, a drawer, tabs and rows to try it on.',
      ),
    ),
    Recorder: Route.at(
      '/recorder',
      about(
        '/recorder',
        'Recorder',
        'Record audio and mark moments in a transcript.',
      ),
    ),
    Haptics: Route.at(
      '/haptics',
      about(
        '/haptics',
        'Haptics',
        'Five haptics by name, what each one looks like, a place to compose your own, and a grid that ripples where you touch it.',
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
