import { Layer } from 'effect';
import { DeskIsland } from '@hybrid/desk-island';
import { LiveActivity } from '@hybrid/live-activity';
import { LiveUpdate } from '@hybrid/live-update';
import { accounts } from '@kestack/plugin-auth-session';
import { BackgroundDownload } from '@kestack/plugin-background-download';
import { BackgroundSync } from '@kestack/plugin-background-sync';
import { Haptics } from '@kestack/plugin-haptics';
import { LiveStatus } from '@kestack/plugin-live-status';
import { Location } from '@kestack/plugin-location';
import { Notifications } from '@kestack/plugin-notifications';
import { Share } from '@kestack/plugin-share';
import { Start } from '@kestack/kabuki/react/start';
import { document } from '@kestack/web-platform/app/document';
import { webUpdates } from '@kestack/web-platform/updates';
import config from '../app.config.ts';
import { Api } from './api/index.ts';
import { App } from './client/views/index.ts';
import { Devtools, Loading, Theme } from './client/views/shared/index.ts';
import './styles.css';

const layer = Layer.mergeAll(
  Api.layer,
  BackgroundDownload.layer,
  BackgroundSync.layer,
  Haptics.layer,
  LiveStatus.layer,
  Location.layer,
  Notifications.layer,
  Share.layer,
  DeskIsland.layer,
  LiveActivity.layer,
  LiveUpdate.layer,
  webUpdates,
  accounts({ url: import.meta.env.VITE_AUTH_URL, app: config }),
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
