import { Effect, Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import {
  BackgroundDownload,
  DownloadSupport,
} from '@kestack/plugin-background-download';
import { BackgroundSync, SyncSupport } from '@kestack/plugin-background-sync';
import { about } from './shared/metadata/index.ts';
import { RuntimeRecord, runtime } from './shared/records/index.ts';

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
