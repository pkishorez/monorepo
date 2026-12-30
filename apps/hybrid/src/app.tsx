import { Layer } from 'effect';
import { Start } from '@kestack/kabuki/react/start';
import { document } from '@kestack/web-platform/app/document';
import { Accounts } from '@kestack/plugin-accounts';
import { AppUpdate } from '@kestack/plugin-app-update';
import { Haptics } from '@kestack/plugin-haptics';
import { WebUpdate } from '@kestack/plugin-web-update';
import { Recorder } from './pages/index.ts';
import { Api } from './api/index.ts';
import { App } from './client/views/index.ts';
import { hapticsOn } from './pages/index.ts';
import { Devtools, Loading, Theme } from './client/views/shared/index.ts';
import './styles.css';

const layer = Layer.mergeAll(
  Api.layer,
  Recorder.layer,
  WebUpdate.layer,
  AppUpdate.layer,
  Haptics.layerWith({ isOn: hapticsOn }),
).pipe(
  Layer.provideMerge(Accounts.layer({ url: import.meta.env.VITE_AUTH_URL })),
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
