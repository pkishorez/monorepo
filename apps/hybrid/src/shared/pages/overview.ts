import { Effect, Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import {
  BackgroundDownload,
  DownloadSupport,
} from '@kestack/capability-background-download';
import {
  BackgroundSync,
  SyncSupport,
} from '@kestack/capability-background-sync';
import { about } from './metadata/index.ts';
import { RuntimeRecord, runtime } from './records/index.ts';

/*
 * The Overview: where the app runs (web, ios, android or desktop, and whether the
 * PWA is installed) and whether each service keeps working once the app
 * is closed, as the service says. Read once, in the browser.
 */

export const Overview = Page.define({
  path: '/',
  requires: [BackgroundDownload, BackgroundSync],
  metadata: about(
    '/',
    'Overview',
    'One app on the web and in Android, iOS and desktop shells: where it runs, and what each background service can do there.',
  ),
  model: {
    runtime: Schema.NullOr(RuntimeRecord),
    download: Schema.NullOr(DownloadSupport),
    sync: Schema.NullOr(SyncSupport),
  },
  message: {
    Read: {
      runtime: RuntimeRecord,
      download: DownloadSupport,
      sync: SyncSupport,
    },
  },
});

export const OverviewLive = Overview.build({
  init: () => ({ model: { runtime: null, download: null, sync: null } }),
  workers: {
    read: {
      run: (self) =>
        Effect.gen(function* () {
          const download = yield* (yield* BackgroundDownload).support;
          const sync = yield* (yield* BackgroundSync).support;
          yield* self.send({
            _tag: 'Read',
            runtime: yield* runtime,
            download,
            sync,
          });
        }),
    },
  },
  on: {
    Read: ({ runtime, download, sync }) => ({
      model: { runtime, download, sync },
    }),
  },
});
