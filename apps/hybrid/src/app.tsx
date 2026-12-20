import { Layer } from 'effect';
import { browser } from '@kestack/auth-toolkit/client/browser';
import { Start } from '@kestack/kabuki/react/start';
import { document } from '@kestack/web-platform/app/document';
import { webUpdates } from '@kestack/web-platform/updates';
import { appUpdateLayer } from '@kestack/plugin-app-update';
import { Haptics } from '@kestack/plugin-haptics';
import { Api } from './api/index.ts';
import { App } from './client/views/index.ts';
import { Devtools, Loading, Theme } from './client/views/shared/index.ts';
import './styles.css';

const layer = Layer.mergeAll(
  Api.layer,
  webUpdates.pipe(Layer.provideMerge(appUpdateLayer)),
  Haptics.layer,
  browser({ url: import.meta.env.VITE_AUTH_URL }),
);

export default Start.app({
  routed: App,
  name: 'hybrid',
  ...document({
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
  loading: <Loading />,
  layer,
});
