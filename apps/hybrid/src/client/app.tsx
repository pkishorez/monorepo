import { Effect, Layer } from 'effect';
import { browser } from '@kestack/auth-toolkit/client/browser';
import { AuthSession } from '@kestack/capability-auth-session';
import { BackgroundDownload } from '@kestack/capability-background-download';
import { BackgroundSync } from '@kestack/capability-background-sync';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { Api } from '../apis/api/index.ts';
import { router } from '../shared/pages/index.ts';
import { Devtools, Theme } from './components/index.ts';
import { AppView } from './views/index.ts';
import './styles.css';

/*
 * The app as Start draws it, on the server and in the browser: the router,
 * the root page's View, the Document, and the browser's Layer: the API
 * Worker's client, the two background services, and the Accounts signed in
 * through the Auth Worker's cookie. Each service wraps its Capacitor
 * plugin, so in a browser it is the web code over the service worker, and
 * inside the Android or iOS app the native one; the pages never ask which.
 * So does sign-in: `sheet` is the system's sign-in sheet in the apps,
 * whose web view Google refuses, and absent in a browser, where sign-in
 * leaves the page as usual. The services are made only once the Layer is
 * built, in the browser: a build runs this module too, to draw the static
 * pages.
 */

/** The scheme the apps are opened with when the sheet ends: their app id, listed in the Auth Worker's `nativeSchemes`. */
const SCHEME = 'app.kishore.hybrid';

const accounts = Layer.unwrap(
  Effect.gen(function* () {
    const sheet = yield* AuthSession.signInSheet(SCHEME);
    return browser({ url: import.meta.env.VITE_AUTH_URL, sheet });
  }),
).pipe(Layer.provide(AuthSession.layer));

const layer = Layer.mergeAll(
  Api.layer,
  Layer.unwrap(Effect.sync(() => BackgroundDownload.layer)),
  Layer.unwrap(Effect.sync(() => BackgroundSync.layer)),
  accounts,
);

export default Start.app({
  router,
  view: AppView,
  name: 'hybrid',
  // The Web Platform's Document, with Kabuki's devtools around every page,
  // from the button in the corner.
  document: document({
    theme: Theme,
    head: <link rel="icon" type="image/svg+xml" href="/favicon.svg" />,
    around: (app) => <Devtools>{app}</Devtools>,
  }),
  layer,
});
