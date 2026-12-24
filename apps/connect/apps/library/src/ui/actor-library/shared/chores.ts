import { Schema } from 'effect';
import type { KeptFile } from '@kestack/connect-sdk/ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { LibraryShape } from '../shape.ts';
import { videoRows } from './selectors.ts';
import { fileVideoId, isOnDevice, keptFile, videoTitle } from './video.ts';

type Seen = Pick<InstanceOf<typeof LibraryShape>, 'data' | 'model'>;

const NotesWanted = Schema.fromJsonString(
  Schema.Struct({
    computerId: Schema.String,
    videoId: Schema.String,
    version: Schema.Finite,
  }),
);

const FileChore = Schema.fromJsonString(
  Schema.Struct({
    computerId: Schema.String,
    path: Schema.String,
    keepAs: Schema.NullOr(Schema.String),
  }),
);

export const readNotesWanted = Schema.decodeSync(NotesWanted);

export const readFileChore = Schema.decodeSync(FileChore);

export const notesWanted = (seen: Seen) => {
  const files = seen.data.files.value ?? [];
  const { opened } = seen.model;
  return videoRows(seen)
    .rows.filter(
      ({ computer: { computerId, reachable }, row }) =>
        reachable &&
        row.status._tag !== 'Deleting' &&
        row.notes > 0 &&
        ((opened?.computerId === computerId &&
          opened.videoId === row.videoId) ||
          files.some(
            (file) =>
              file.computerId === computerId &&
              fileVideoId(file.path) === row.videoId,
          )),
    )
    .map(({ computer: { computerId }, row: { videoId, notes } }) =>
      Schema.encodeSync(NotesWanted)({ computerId, videoId, version: notes }),
    );
};

const fileChores = (
  files: ReadonlyArray<KeptFile>,
  { computerId, path }: KeptFile,
  one: ReturnType<typeof videoRows>['rows'][number] | undefined,
): ReadonlyArray<typeof FileChore.Type> => {
  const forget = [{ computerId, path, keepAs: null }];
  if (one === undefined || one.row.status._tag === 'Deleting') return forget;
  const { computer, row } = one;
  const short = row.short?.file ?? null;
  if (path === row.original?.path || path === short?.path) return [];
  if (short === null || isOnDevice(files, computer, short)) return forget;
  return keptFile(files, computer, short) === null
    ? [{ computerId, path: short.path, keepAs: videoTitle(row) }]
    : [];
};

export const filesWanted = (seen: Seen) => {
  const files = seen.data.files.value ?? [];
  const { rows } = videoRows(seen);
  const known = (seen.data.videos.value ?? []).filter(
    ({ reachable, read }) =>
      reachable &&
      read._tag === 'Success' &&
      !read.fetching &&
      !read.stale &&
      !read.paused,
  );
  const chores = files
    .filter((file) =>
      known.some(({ computerId }) => computerId === file.computerId),
    )
    .flatMap((file) =>
      fileChores(
        files,
        file,
        rows.find(
          ({ computer, row }) =>
            computer.computerId === file.computerId &&
            row.videoId === fileVideoId(file.path),
        ),
      ),
    )
    .map((chore) => Schema.encodeSync(FileChore)(chore));
  return [...new Set(chores)];
};
