import { Effect, Queue, Stream } from 'effect';
import type {
  DownloadsPlugin,
  NativeDownload,
  NativeList,
  Reason,
} from '../contract/index.ts';
import {
  DownloadsError,
  type Download,
  type DownloadsService,
  type DownloadsSupport,
  type DownloadStatus,
} from './downloads.ts';

const REASONS: ReadonlyArray<Reason> = ['NotFound', 'NotDone', 'Failed'];

const failureOf = (error: unknown) => {
  const code = (error as { readonly code?: unknown } | null)?.code;
  return new DownloadsError({
    reason: REASONS.find((reason) => reason === code) ?? 'Failed',
    why:
      error instanceof Error && error.message !== ''
        ? error.message
        : 'The download did not answer.',
  });
};

const asked = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: failureOf });

const statusOf = ({
  state,
  done,
  total,
  why,
}: NativeDownload): DownloadStatus => {
  switch (state) {
    case 'Downloading':
      return { _tag: 'Downloading', done, total };
    case 'Paused':
      return { _tag: 'Paused', done, total };
    case 'Done':
      return { _tag: 'Done', size: done };
    case 'Failed':
      return { _tag: 'Failed', why: why ?? 'The download stopped.' };
  }
};

const listOf = ({ downloads }: NativeList): ReadonlyArray<Download> =>
  downloads.map((one) => ({
    id: one.id,
    url: one.url,
    title: one.title,
    status: statusOf(one),
  }));

const fetched = async (plugin: DownloadsPlugin, id: string) => {
  const { url } = await plugin.url({ id });
  const response = await fetch(url);
  if (response.status >= 400) throw new Error('The file could not be read.');
  return response.blob();
};

export const downloadsOver = (
  plugin: DownloadsPlugin,
  support: DownloadsSupport,
  openFile: (id: string) => Promise<Blob> = (id) => fetched(plugin, id),
): DownloadsService => {
  const file = (id: string) => asked(() => openFile(id));
  const url = (id: string) =>
    Effect.map(
      asked(() => plugin.url({ id })),
      ({ url }) => url,
    );
  return {
    support,
    start: ({ id, url, title = id, sha256 = null }) =>
      asked(() =>
        plugin.start({
          id,
          url,
          title,
          sha256: sha256?.toLowerCase() ?? null,
        }),
      ),
    pause: (id) => asked(() => plugin.pause({ id })),
    resume: (id) => asked(() => plugin.resume({ id })),
    remove: (id) => asked(() => plugin.remove({ id })),
    list: Stream.callback<ReadonlyArray<Download>, DownloadsError>(
      (queue) =>
        Effect.gen(function* () {
          yield* Effect.acquireRelease(
            asked(() =>
              plugin.addListener('list', (list) => {
                Queue.offerUnsafe(queue, listOf(list));
              }),
            ),
            (handle) => Effect.ignore(asked(() => handle.remove())),
          );
          const now = yield* asked(() => plugin.list());
          Queue.offerUnsafe(queue, listOf(now));
        }),
      { bufferSize: 1, strategy: 'sliding' },
    ),
    url,
    file,
    read: (id) =>
      Effect.flatMap(file(id), (blob) =>
        asked(async () => new Uint8Array(await blob.arrayBuffer())),
      ),
  };
};
