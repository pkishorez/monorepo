import { Clock, Context, Duration, Effect, Layer, Stream } from 'effect';
import { Runtime, Stopped } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import {
  type Check,
  type FilesService,
  type KitServices,
  Plugin,
} from '@kestack/connect-plugin/server';
import {
  type Item,
  ItemNotFound,
  NotALink,
  type Notes,
} from '../../actions.ts';
import {
  cleanLink,
  isVideoLink,
  sameLink,
  siteOf,
  titleOf,
} from '../../links.ts';
import { LibraryPlugin } from '../../plugin.ts';
import type { Kind, Want } from '../../tables.ts';
import { Items } from './actor-items/index.ts';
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
import {
  type Downloader,
  type Ears,
  type Judge,
  type Pages,
  Setup,
  type Workshop,
} from './services.ts';
import {
  type Asked,
  type Row,
  Shelf,
} from './services/shelf/contract/index.ts';

const ANSWER_WITHIN = Duration.seconds(30);

const sameFolder = (one: string | null, other: string | null) =>
  one?.toLowerCase() === other?.toLowerCase();

const matches = (item: Item, words: ReadonlyArray<string>) => {
  const text =
    `${item.title} ${item.source} ${item.folder ?? ''} ${item.about} ${item.url}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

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

const shelfOver = Effect.map(Effect.context<Working>(), (context) => {
  const run = <A, E>(effect: Effect.Effect<A, E, Working>) =>
    effect.pipe(Effect.provideContext(context));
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
  });
});

class Shelved extends Context.Service<
  Shelved,
  {
    readonly items: LiveInstance<typeof Items>;
    readonly files: FilesService;
    readonly changes: Stream.Stream<ReadonlyArray<Item>>;
  }
>()('Library/server/Shelved') {}

const leaving = (tag: string) => tag === 'Removing' || tag === 'Gone';

const listOf = (
  files: FilesService,
  items: ReadonlyArray<{
    readonly _tag: string;
    readonly model: { readonly row: Row };
  }>,
) => {
  const shown = itemOf(files);
  return items
    .filter((item) => !leaving(item._tag))
    .map((item) => shown(item.model.row))
    .sort((a, b) => b.placedAt - a.placedAt);
};

const opened = Layer.effect(
  Shelved,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its library');
    const files = yield* Plugin.files;
    const shelf = yield* shelfOver.pipe(
      Effect.provideService(Library, { files }),
    );
    const runtime = yield* Runtime.scoped(Items, {
      layer: Layer.succeed(Shelf, shelf),
    });
    const rows = new WeakMap<Row, Item>();
    const shown = (row: Row) => {
      const known = rows.get(row);
      if (known !== undefined) return known;
      const item = itemOf(files)(row);
      rows.set(row, item);
      return item;
    };
    return {
      items: runtime.root,
      files,
      changes: runtime.changes.pipe(
        Stream.filter(({ root }) => root._tag !== 'Recovering'),
        Stream.map(({ root }) =>
          root.children.items
            .filter((item) => !leaving(item._tag))
            .map((item) => shown(item.model.row))
            .sort((a, b) => b.placedAt - a.placedAt),
        ),
        Stream.changesWith(
          (one, other) =>
            one.length === other.length &&
            one.every((item, i) => item === other[i]),
        ),
      ),
    };
  }),
);

const bounded = <A, E>(
  effect: Effect.Effect<A, E | Stopped>,
): Effect.Effect<A, Exclude<E, Stopped>> =>
  effect.pipe(
    Effect.timeoutOrElse({
      duration: ANSWER_WITHIN,
      orElse: () => Effect.die(new Error('The library did not answer in time')),
    }),
    Effect.catchIf(
      (error): error is Stopped => error instanceof Stopped,
      (stopped) => Effect.die(stopped),
    ),
  ) as Effect.Effect<A, Exclude<E, Stopped>>;

const recovered = Effect.flatMap(Shelved, ({ items }) =>
  bounded(items.until((now) => now._tag !== 'Recovering')),
);

const listed = Effect.gen(function* () {
  const { files } = yield* Shelved;
  return listOf(files, (yield* recovered).children.items);
});

const itemAt = (id: string) =>
  Effect.flatMap(recovered, (items) => {
    const item = items.child('items', id);
    return item === undefined || leaving(item._tag)
      ? Effect.fail(new ItemNotFound({ id }))
      : Effect.succeed(item);
  });

const found = (id: string) => Effect.map(itemAt(id), (item) => item.model.row);

const shown = (row: Row) =>
  Effect.map(Shelved, ({ files }) => itemOf(files)(row));

type ItemInstance = Effect.Success<ReturnType<typeof itemAt>>;

const asked = (
  id: string,
  ask: (item: ItemInstance) => Effect.Effect<Row, ItemNotFound | Stopped>,
) =>
  Effect.flatMap(itemAt(id), (item) =>
    Effect.flatMap(bounded(ask(item)), shown),
  );

const spelled = (folder: string | null) =>
  Effect.map(
    listed,
    (items) =>
      items.find((item) => folder !== null && sameFolder(item.folder, folder))
        ?.folder ?? folder,
  );

const summaryIn = (item: Row) =>
  item.kind === 'bookmark' ? pageSummaryOf(item) : summaryOf(item);

const kept = <A, E, R>(effect: Effect.Effect<A, E, R | Library>) =>
  Effect.flatMap(Shelved, ({ files }) =>
    effect.pipe(Effect.provideService(Library, { files })),
  );

export const libraryServer = <R extends KitServices<typeof LibraryPlugin>>(
  services: Layer.Layer<
    Downloader | Setup | Workshop | Ears | Judge | Pages,
    never,
    R
  >,
  checks: ReadonlyArray<Check> = [],
) =>
  Plugin.server(LibraryPlugin, {
    checks,
    layer: opened.pipe(Layer.provideMerge(services)),
    handlers: {
      save_item: ({ url, kind, next, folder, want, trim: choice }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const now = yield* Clock.currentTimeMillis;
          const is = kind ?? (isVideoLink(link) ? 'video' : 'bookmark');
          const keeps = wantFor(is, want ?? 'ready');
          const { items } = yield* Shelved;
          const row: Row = {
            id: crypto.randomUUID(),
            kind: is,
            want: keeps,
            url: link,
            title: titleOf(link),
            source: siteOf(link),
            about: '',
            picture: null,
            framed: false,
            next: next ?? true,
            folder: yield* spelled(folder ?? null),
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
            edit:
              is === 'video' ? firstEdit(keeps, choice ?? 'light', now) : null,
          };
          const id = yield* bounded(
            items.operations.save({ link: sameLink(link), row }),
          );
          const isNew = id === row.id;
          return yield* isNew
            ? shown(row)
            : Effect.flatMap(Effect.orDie(found(id)), shown);
        }),
      list_items: ({ next, folder, text }) =>
        Effect.map(listed, (items) => {
          const words = (text ?? '').toLowerCase().split(/\s+/);
          return {
            items: items.filter(
              (item) =>
                (next === undefined || item.next === next) &&
                (folder === undefined || sameFolder(item.folder, folder)) &&
                matches(item, words),
            ),
          };
        }),
      item_info: ({ id }) => Effect.flatMap(found(id), shown),
      move_item: ({ id, next, folder }) =>
        Effect.gen(function* () {
          const spelt =
            folder === undefined ? undefined : yield* spelled(folder);
          return yield* asked(id, (item) =>
            item.operations.place({
              ...(next === undefined ? {} : { next }),
              ...(spelt === undefined ? {} : { folder: spelt }),
            }),
          );
        }),
      rename_folder: ({ from, to }) =>
        Effect.gen(function* () {
          const name = sameFolder(from, to) ? to : yield* spelled(to);
          const inside = (yield* listed).filter((item) =>
            sameFolder(item.folder, from),
          );
          return {
            items: yield* Effect.forEach(inside, ({ id }) =>
              Effect.orDie(
                asked(id, (item) => item.operations.file({ folder: name })),
              ),
            ),
          };
        }),
      watched_item: ({ id, watched }) =>
        asked(id, (item) => item.operations.watch({ watched })),
      retry_item: ({ id }) =>
        asked(id, (item) =>
          item.operations.arrange({ asked: { _tag: 'Retry' } }),
        ),
      remove_item: ({ id }) =>
        Effect.gen(function* () {
          const item = yield* itemAt(id);
          yield* item.operations.remove({}).pipe(
            Effect.catchIf(
              (error): error is Stopped => error instanceof Stopped,
              () => Effect.void,
            ),
            Effect.timeoutOrElse({
              duration: ANSWER_WITHIN,
              orElse: () =>
                Effect.die(new Error('The library did not answer in time')),
            }),
          );
          return { removed: id };
        }),
      want_item: ({ id, want }) =>
        asked(id, (item) =>
          item.operations.arrange({ asked: { _tag: 'Want', want } }),
        ),
      trim_item: ({ id, choice }) =>
        asked(id, (item) =>
          item.operations.arrange({ asked: { _tag: 'Trim', choice } }),
        ),
      cancel_trim: ({ id }) =>
        asked(id, (item) =>
          item.operations.arrange({ asked: { _tag: 'Cancel' } }),
        ),
      item_transcript: ({ id, version }) =>
        Effect.flatMap(found(id), (row) => kept(transcriptOf(row, version))),
      item_summary: ({ id }) =>
        Effect.flatMap(found(id), (row) => kept(summaryIn(row))),
      item_cuts: ({ id }) =>
        Effect.flatMap(found(id), (row) => kept(cutsFor(row))),
      item_text: ({ id }) =>
        Effect.flatMap(found(id), (row) => kept(textOf(row))),
      item_notes: ({ id, file }) =>
        Effect.gen(function* () {
          const row = yield* found(id);
          const notes: Notes = yield* kept(
            Effect.gen(function* () {
              return {
                summary: yield* summaryIn(row),
                original: yield* transcriptOf(row, 'original'),
                trimmed: yield* transcriptOf(row, 'trimmed'),
                cuts: yield* cutsFor(row),
                text: yield* textOf(row),
              };
            }),
          );
          if (!file) return { ...notes, url: null };
          const { files } = yield* Shelved;
          yield* Effect.flatMap(itemAt(id), (item) =>
            bounded(item.operations.share({ notes })),
          );
          return { ...notes, url: files.url(sharedOf(id)) };
        }),
      watch: () => Stream.unwrap(Effect.map(Shelved, ({ changes }) => changes)),
    },
  });
