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
import { Start } from '@kestack/kabuki/next/start';
import type { NeedsOf } from '@kestack/kabuki/next/start/types';
import { document } from '@kestack/web-platform/app/document/next';
import shell from '../shell.config.ts';
import { Api } from './api/index.ts';
import { App } from './client/views/index.ts';
import { Devtools, Theme, devtools } from './client/views/shared/index.ts';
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
  accounts({ url: import.meta.env.VITE_AUTH_URL, shell }),
);

const withCurrentAccountFromTheAppActor = layer as Layer.Layer<
  NeedsOf<typeof App>
>;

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
  layer: withCurrentAccountFromTheAppActor,
  attach: [devtools],
});
