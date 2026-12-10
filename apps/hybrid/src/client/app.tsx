import { Effect, Layer } from 'effect';
import { DeskIsland } from '@hybrid/desk-island';
import { LiveActivity } from '@hybrid/live-activity';
import { LiveUpdate } from '@hybrid/live-update';
import { accounts } from '@kestack/plugin-auth-session';
import { BackgroundDownload } from '@kestack/plugin-background-download';
import { BackgroundSync } from '@kestack/plugin-background-sync';
import { Haptics } from '@kestack/plugin-haptics';
import { Location } from '@kestack/plugin-location';
import { Notifications } from '@kestack/plugin-notifications';
import { Share } from '@kestack/plugin-share';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import shell from '../../shell.config.ts';
import { Api } from '../apis/api/index.ts';
import { router } from '../shared/pages/index.ts';
import { Devtools, Theme } from './components/index.ts';
import { AppView } from './views/index.ts';
import './styles.css';

/*
 * The app as Start draws it, on the server and in the browser: the router,
 * the root page's View, the Document, and the browser's Layer: the API
 * Worker's client, the two background services, and the Accounts signed in
 * through the Auth Worker's cookie. Each service asks the platform for its
 * plugin: the web code over the service worker in a browser, native code
 * inside the Android or iOS app, the main process in the desktop app; the
 * pages never ask which. So does sign-in: inside any shell, whose web view
 * Google refuses, it goes through the system's sign-in sheet and ends on
 * the shell's id. The services are made only once the Layer is built, in
 * the browser: a build runs this module too, to draw the static pages.
 */

const layer = Layer.mergeAll(
  Api.layer,
  Layer.unwrap(Effect.sync(() => BackgroundDownload.layer)),
  Layer.unwrap(Effect.sync(() => BackgroundSync.layer)),
  Haptics.layer,
  Location.layer,
  Notifications.layer,
  Share.layer,
  DeskIsland.layer,
  LiveActivity.layer,
  LiveUpdate.layer,
  accounts({ url: import.meta.env.VITE_AUTH_URL, shell }),
);

export default Start.app({
  router,
  view: AppView,
  name: 'hybrid',
  // The Web Platform's Document, with Kabuki's devtools around every page,
  // from the button in the corner.
  document: document({
    theme: Theme,
    head: (
      <link
        rel="icon"
        type="image/svg+xml"
        href="/favicon.svg"
        data-theme-href="/favicon-{theme}.svg"
      />
    ),
    around: (app) => <Devtools>{app}</Devtools>,
  }),
  layer,
});
