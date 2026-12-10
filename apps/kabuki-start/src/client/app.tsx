import { Effect, Layer } from 'effect';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { HelloHttp } from '../apis/hello-http/index.ts';
import { HelloRpc } from '../apis/hello-rpc/index.ts';
import { PocketRpc } from '../apis/pocket/index.ts';
import { Forecasts, router } from '../shared/pages/index.ts';
import { Devtools, Theme } from './components/index.ts';
import { AppView } from './views/index.ts';
import './styles.css';

/*
 * The app as Start draws it, on the server and in the browser: the router,
 * the root page's View, the Document, and the browser's Layer: Accounts
 * from the Auth Worker, and a client per API Worker, each call going with
 * the session cookie, and the Forecasts service the Queries page reads;
 * Start adds the Query cache. Where the Auth Worker is comes from the site's
 * `VITE_AUTH_URL`, which Alchemy sets and Vite inlines. The Accounts last
 * seen are kept in IndexedDB, without tokens, so the header opens on the
 * avatar while the Auth Worker confirms it; the table is opened only once
 * the Layer is built, in the browser. So is the Replica Store, one
 * IndexedDB database per Pocket Instance under `kabuki-start/`, shared by
 * the browser's tabs, which the root page binds the Pocket Replica to,
 * and so is where the Auth Worker is read: a build runs this module too,
 * to draw the static pages, and only a deploy says where it is.
 */

const remembered = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.bind(browserAccountsTable, {
        database: IDB.database({ databaseName: 'kabuki-start' }),
        mode: 'disposable',
      }).layer,
  ),
);

const replicas = Layer.unwrap(
  Effect.sync(() => IdbStore.make({ name: 'kabuki-start' })),
);

const layer = Layer.mergeAll(
  HelloHttp.layer,
  HelloRpc.layer,
  PocketRpc.layer,
  Forecasts.layer,
  replicas,
).pipe(
  Layer.provideMerge(
    Layer.unwrap(
      Effect.sync(() =>
        browser({ url: import.meta.env.VITE_AUTH_URL, cache: remembered }),
      ),
    ),
  ),
);

export default Start.app({
  router,
  view: AppView,
  name: 'kabuki-start',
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
