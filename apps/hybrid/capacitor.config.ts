import type { CapacitorConfig } from '@capacitor/cli';

/*
 * The Android and iOS shells. Each loads the live site, as a browser
 * would: the same origin, so the same cookies (the Auth Worker's, shared
 * with every origin on the domain), and the same service worker, which
 * keeps the app working offline after its first launch and brings a new
 * deploy to the app as it does to the PWA. The shells add the native
 * plugins, which Capacitor's bridge gives the live page.
 *
 * `HYBRID_URL` picks the site: production unless set, a PR's preview or a
 * dev server for testing. `pnpm native` also writes it for the one page
 * the shells carry, `native/offline.html`, shown when the first launch
 * finds no network.
 *
 * iOS lets a web view's page run a service worker only on its App-Bound
 * Domains (`WKAppBoundDomains` in Info.plist, which lists `kishore.app`
 * and so every subdomain), with navigation limited to them.
 */

const url = process.env['HYBRID_URL'] ?? 'https://hybrid.kishore.app';

const config: CapacitorConfig = {
  appId: 'app.kishore.hybrid',
  appName: 'Hybrid',
  webDir: 'native',
  server: { url, errorPath: 'offline.html' },
  ios: { limitsNavigationsToAppBoundDomains: true },
};

export default config;
