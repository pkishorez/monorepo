import { Schema } from 'effect';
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
        'One app on the web and in Android, iOS and desktop shells: where it runs, and what each background service can do there.',
      ),
    ),
    SelfTest: Route.at('/self-test', {
      query: {
        auto: Schema.optionalKey(Schema.String),
        run: Schema.optionalKey(Schema.String),
      },
      ...about(
        '/self-test',
        'Self-test',
        'Every promise of the two background services checked on this device against the real API Worker, and reported.',
      ),
    }),
    Downloads: Route.at(
      '/downloads',
      about(
        '/downloads',
        'Downloads',
        'Large downloads that go on while the app sleeps: start one, watch it, cancel it, and check what arrived.',
      ),
    ),
    LiveStatus: Route.at(
      '/live-status',
      about(
        '/live-status',
        'Live Status',
        'One unified live status across Dynamic Island, Lock Screen, Android Live Updates, Desktop Desk Island, and Web.',
      ),
    ),
    Sync: Route.at(
      '/sync',
      about(
        '/sync',
        'Sync',
        'An outbox that sends each note once the network allows, retries what the server refuses for now, and lets the server drop repeats.',
      ),
    ),
    Haptics: Route.at(
      '/haptics',
      about(
        '/haptics',
        'Haptics',
        'Touch feedback you feel: taps, outcomes and ticks, from the Taptic Engine, the vibrator, or a browser’s buzz.',
      ),
    ),
    Location: Route.at(
      '/location',
      about(
        '/location',
        'Location',
        'Where the device is, with the person’s permission: once, or followed as it moves.',
      ),
    ),
    Notifications: Route.at(
      '/notifications',
      about(
        '/notifications',
        'Notifications',
        'Notifications from the app: now wherever they exist, and later, even with the app closed, in the iOS and Android apps.',
      ),
    ),
    Share: Route.at(
      '/share',
      about(
        '/share',
        'Share',
        'Share what the person is looking at through the system’s share sheet, or copy it where there is none.',
      ),
    ),
    DeskIsland: Route.at(
      '/desk-island',
      about(
        '/desk-island',
        'Desk Island',
        'A timer in a pill at the top of the screen, over every app: the desktop app’s own.',
      ),
    ),
    LiveActivity: Route.at(
      '/live-activity',
      about(
        '/live-activity',
        'Live Activity',
        'A timer in the Dynamic Island and on the Lock Screen: the iOS app’s own.',
      ),
    ),
    LiveUpdate: Route.at(
      '/live-update',
      about(
        '/live-update',
        'Live Update',
        'A timer as an ongoing notification Android counts down: the Android app’s own.',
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
