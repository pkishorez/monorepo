import { Context, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import { siteOf, titleOf } from '../../../../actions.ts';
import type { Kind, Want } from '../../../../tables.ts';
import type { Downloader } from '../../downloader/contract/index.ts';
import type { Ears } from '../../ears/contract/index.ts';
import type { Judge } from '../../judge/contract/index.ts';
import type { Pages } from '../../pages/contract/index.ts';
import { Setup } from '../../setup/contract/index.ts';
import type { Workshop } from '../../workshop/contract/index.ts';
import { type Asked, type Row, Shelf } from '../contract/index.ts';
import {
  arranged,
  cancelled,
  cutsFor,
  firstEdit,
  summaryOf,
  transcriptOf,
  trim,
} from './editor.ts';
import {
  everyRow,
  fetched,
  forgotten,
  itemOf,
  Library,
  rowKept,
  shared,
  sharedOf,
} from './library.ts';
import { pageSummaryOf, read, textDropped, textOf } from './reader.ts';

const wantFor = (kind: Kind, want: Want): Want =>
  kind === 'bookmark' && want === 'download' ? 'ready' : want;

const readAgain = (row: Row, change: { readonly want?: Want }): Row => ({
  ...row,
  ...change,
  state: 'queued',
  progress: 0,
  error: null,
});

const wanted = (row: Row, want: Want) =>
  Effect.gen(function* () {
    const keeps = wantFor(row.kind, want);
    if (keeps === row.want) return row;
    const { files } = yield* Library;
    yield* Effect.ignore(files.remove(sharedOf(row.id)));
    if (row.kind === 'video')
      return yield* arranged(row, keeps, row.edit?.choice ?? 'light');
    if (keeps === 'ready') return readAgain(row, { want: keeps });
    yield* textDropped(row.id);
    return row.state === 'ready'
      ? { ...row, want: keeps, error: null }
      : readAgain(row, { want: keeps });
  });

const retried = (row: Row) => {
  if (row.kind === 'bookmark') return Effect.succeed(readAgain(row, {}));
  const { edit } = row;
  return row.state === 'failed' ||
    edit?.state === 'failed' ||
    (edit?.state === 'ready' && (edit.error !== null || edit.missing !== null))
    ? arranged(row, row.want, edit?.choice ?? 'light')
    : Effect.succeed(row);
};

const arrange = (
  row: Row,
  asked: Asked,
): Effect.Effect<Row, never, Library> => {
  switch (asked._tag) {
    case 'Retry':
      return retried(row);
    case 'Trim':
      return row.kind === 'video'
        ? arranged(row, 'ready', asked.choice)
        : Effect.succeed(row);
    case 'Cancel':
      return cancelled(row);
    case 'Want':
      return wanted(row, asked.want);
  }
};

type Working =
  | Library
  | Downloader
  | Setup
  | Workshop
  | Ears
  | Judge
  | Pages
  | Effect.Services<typeof everyRow>
  | Effect.Services<ReturnType<typeof Plugin.status>>;

export const shelf = Layer.effect(
  Shelf,
  Effect.gen(function* () {
    const files = yield* Plugin.files;
    const context = yield* Effect.context<Exclude<Working, Library>>().pipe(
      Effect.map(Context.add(Library, { files })),
    );
    const run = <A, E>(effect: Effect.Effect<A, E, Working>) =>
      effect.pipe(Effect.provideContext(context));
    const shown = itemOf(files);
    return Shelf.of({
      load: run(Effect.orDie(everyRow)),
      keep: (row, write) => run(rowKept(row, write)),
      forget: (id) => run(forgotten(id)),
      share: (id, notes) => run(shared(id, notes)),
      missing: run(Effect.flatMap(Setup, (setup) => setup.missing)),
      install: (missing) =>
        Context.get(context, Setup).install(
          missing as Parameters<Setup['Service']['install']>[0],
        ),
      said: (line, kind) => run(Plugin.status(line, kind)),
      fetch: (row, told) => run(fetched(row, told)),
      read: (row, told) => run(read(row, told)),
      trim: (row, told) => run(trim(row, told)),
      arrange: (row, asked) => run(arrange(row, asked)),
      drafted: ({ id, link, kind, want, next, folder, choice, now }) => {
        const keeps = wantFor(kind, want);
        return {
          id,
          kind,
          want: keeps,
          url: link,
          title: titleOf(link),
          source: siteOf(link),
          about: '',
          picture: null,
          framed: false,
          next,
          folder,
          placedAt: now,
          watched: 0,
          savedAt: now,
          readyAt: null,
          state: 'queued',
          progress: 0,
          error: null,
          duration: null,
          language: null,
          file: null,
          size: null,
          edit: kind === 'video' ? firstEdit(keeps, choice, now) : null,
        };
      },
      shown,
      transcript: (row, version) => run(transcriptOf(row, version)),
      summary: (row) =>
        run(row.kind === 'bookmark' ? pageSummaryOf(row) : summaryOf(row)),
      cuts: (row) => run(cutsFor(row)),
      text: (row) => run(textOf(row)),
      sharedUrl: (id) => files.url(sharedOf(id)),
    });
  }),
);
