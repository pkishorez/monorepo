import { Schema } from 'effect';
import type { KeptFile } from '@kestack/connect-sdk/ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { LibraryShape } from '../shape.ts';
import { videoRows } from './selectors.ts';
import { keptFile, titleOf } from './video.ts';

type Seen = Pick<InstanceOf<typeof LibraryShape>, 'data' | 'model'>;

const NotesWanted = Schema.fromJsonString(
  Schema.Struct({
    computerId: Schema.String,
    videoId: Schema.String,
    version: Schema.Finite,
  }),
);

const FileOutdated = Schema.fromJsonString(
  Schema.Struct({
    computerId: Schema.String,
    path: Schema.String,
    now: Schema.NullOr(
      Schema.Struct({ path: Schema.String, title: Schema.String }),
    ),
  }),
);

export const readNotesWanted = Schema.decodeSync(NotesWanted);

export const readFileOutdated = Schema.decodeSync(FileOutdated);

const videoIdOf = (path: string) => path.split('/')[1];

export const notesWanted = (seen: Seen) => {
  const files = seen.data.files.value ?? [];
  const { opened } = seen.model;
  return videoRows(seen)
    .rows.filter(
      ({ computer: { computerId, reachable }, row }) =>
        reachable &&
        row.notes > 0 &&
        ((opened?.computerId === computerId &&
          opened.videoId === row.videoId) ||
          files.some(
            (file) =>
              file.computerId === computerId &&
              videoIdOf(file.path) === row.videoId,
          )),
    )
    .map(({ computer: { computerId }, row: { videoId, notes } }) =>
      Schema.encodeSync(NotesWanted)({ computerId, videoId, version: notes }),
    );
};

const outdated = (
  files: ReadonlyArray<KeptFile>,
  { computerId, path }: KeptFile,
  one: ReturnType<typeof videoRows>['rows'][number] | undefined,
) => {
  if (one === undefined || one.row.status._tag === 'Deleting')
    return [{ computerId, path, now: null }];
  const { computer, row } = one;
  const { original, short } = row;
  if (path === original?.path || path === short?.file?.path) return [];
  const instead = short?.file ?? original;
  return [
    {
      computerId,
      path,
      now:
        instead === null || keptFile(files, computer, instead) !== null
          ? null
          : { path: instead.path, title: titleOf(row) },
    },
  ];
};

export const filesOutdated = (seen: Seen) => {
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
  return files
    .filter((file) =>
      known.some(({ computerId }) => computerId === file.computerId),
    )
    .flatMap((file) =>
      outdated(
        files,
        file,
        rows.find(
          ({ computer, row }) =>
            computer.computerId === file.computerId &&
            row.videoId === videoIdOf(file.path),
        ),
      ),
    )
    .map((file) => Schema.encodeSync(FileOutdated)(file));
};
