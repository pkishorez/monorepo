import { Effect, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  BackgroundDownload,
  DownloadSupport,
} from '@kestack/plugin-background-download';
import { BackgroundSync, SyncSupport } from '@kestack/plugin-background-sync';
import { RuntimeRecord, runtime } from './shared/records/index.ts';

export const Overview = Actor.define('Overview', {
  requires: [BackgroundDownload, BackgroundSync],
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
