import { Effect, Layer } from 'effect';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { HelloHttp, HelloRpc, PocketRpc } from '../apis/index.ts';
import { Forecasts, router } from '../pages/index.ts';
import { Devtools, Theme } from './views/shared/index.ts';
import { AppView } from './views/index.ts';
import './styles.css';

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
