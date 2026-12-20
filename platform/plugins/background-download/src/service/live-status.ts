import {
  formatBytes,
  LiveStatus,
  type LiveStatusInput,
} from '@kestack/plugin-live-status';
import { platform } from '@kestack/web-platform/plugins';
import { Effect, Stream } from 'effect';
import type { Download } from '../contract/index.ts';
import { BackgroundDownload } from './service.ts';

export const downloadLiveStatusId = (id: string) => `download:${id}`;

export const toLiveStatusInput = (
  download: Download,
  options: { readonly group?: string; readonly deepLink?: string } = {},
): LiveStatusInput => {
  const subtitle =
    download.state === 'failed'
      ? (download.error ?? 'Download failed')
      : download.state === 'paused'
        ? download.total !== null
          ? `Paused · ${formatBytes(download.received)} / ${formatBytes(download.total)}`
          : `Paused · ${formatBytes(download.received)}`
        : download.state === 'done'
          ? `Ready offline · ${formatBytes(download.received)}`
          : download.total !== null
            ? `${formatBytes(download.received)} / ${formatBytes(download.total)}`
            : download.received > 0
              ? formatBytes(download.received)
              : 'Starting…';

  return {
    id: downloadLiveStatusId(download.id),
    ...(options.group !== undefined ? { group: options.group } : {}),
    ...(options.deepLink !== undefined ? { deepLink: options.deepLink } : {}),
    title: download.title,
    subtitle,
    icon: 'download',
    state:
      download.state === 'done'
        ? 'done'
        : download.state === 'failed'
          ? 'failed'
          : download.state === 'paused'
            ? 'paused'
            : 'active',
    body: {
      kind: 'progress',
      current: download.received,
      total: download.total,
      unit: 'bytes',
    },
  };
};

export const mirrorDownloadsToLiveStatus = (
  options: {
    readonly group?: string;
    readonly deepLink?: string;
    readonly dismissAfterMs?: number;
  } = {},
): Effect.Effect<void, never, BackgroundDownload | LiveStatus> =>
  Effect.gen(function* () {
    const on = platform();
    if (on.shell === 'ios' || on.shell === 'android') return;
    const downloads = yield* BackgroundDownload;
    const status = yield* LiveStatus;
    const dismissAfterMs = options.dismissAfterMs ?? 5_000;

    const push = (download: Download) => {
      const id = downloadLiveStatusId(download.id);
      if (download.state === 'cancelled') {
        return Effect.ignore(status.end({ id }));
      }
      if (download.state === 'done' || download.state === 'failed') {
        return Effect.ignore(
          status.upsert(toLiveStatusInput(download, options)).pipe(
            Effect.andThen(
              status.end({
                id,
                title: download.title,
                subtitle:
                  download.state === 'done'
                    ? `Ready offline · ${formatBytes(download.received)}`
                    : (download.error ?? 'Download failed'),
                state: download.state,
                dismissAfterMs,
              }),
            ),
          ),
        );
      }
      return Effect.ignore(status.upsert(toLiveStatusInput(download, options)));
    };

    for (const existing of yield* downloads.list) {
      if (
        existing.state === 'queued' ||
        existing.state === 'running' ||
        existing.state === 'paused'
      ) {
        yield* push(existing);
      }
    }

    yield* Stream.runForEach(downloads.changes, push);
  });
