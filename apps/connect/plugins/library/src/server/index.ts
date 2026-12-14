import { Clock, Context, Duration, Effect, Layer, Stream } from 'effect';
import { Runtime, Stopped } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import {
  type Check,
  type KitServices,
  Plugin,
} from '@kestack/connect-plugin/server';
import {
  cleanLink,
  isVideoLink,
  type Item,
  ItemNotFound,
  NotALink,
  type Notes,
  sameLink,
} from '../actions.ts';
import { LibraryPlugin } from '../plugin.ts';
import { Items } from './actor-items/index.ts';
import type { Downloader } from './services/downloader/contract/index.ts';
import { ytDlp } from './services/downloader/real/index.ts';
import type { Ears } from './services/ears/contract/index.ts';
import { sherpa } from './services/ears/real/index.ts';
import type { Judge } from './services/judge/contract/index.ts';
import { claude } from './services/judge/real/index.ts';
import type { Pages } from './services/pages/contract/index.ts';
import { pagesOver } from './services/pages/real/index.ts';
import type { Setup } from './services/setup/contract/index.ts';
import { checks, onPath } from './services/setup/real/index.ts';
import { type Row, Shelf } from './services/shelf/contract/index.ts';
import { shelf } from './services/shelf/real/index.ts';
import type { Workshop } from './services/workshop/contract/index.ts';
import { ffmpeg } from './services/workshop/real/index.ts';

const ANSWER_WITHIN = Duration.seconds(30);

const sameFolder = (one: string | null, other: string | null) =>
  one?.toLowerCase() === other?.toLowerCase();

const matches = (item: Item, words: ReadonlyArray<string>) => {
  const text =
    `${item.title} ${item.source} ${item.folder ?? ''} ${item.about} ${item.url}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

class Shelved extends Context.Service<
  Shelved,
  {
    readonly items: LiveInstance<typeof Items>;
    readonly shelf: Shelf['Service'];
    readonly changes: Stream.Stream<ReadonlyArray<Item>>;
  }
>()('Library/server/Shelved') {}

const leaving = (tag: string) => tag === 'Removing' || tag === 'Gone';

const listOf = (
  shown: (row: Row) => Item,
  items: ReadonlyArray<{
    readonly _tag: string;
    readonly model: { readonly row: Row };
  }>,
) =>
  items
    .filter((item) => !leaving(item._tag))
    .map((item) => shown(item.model.row))
    .sort((a, b) => b.placedAt - a.placedAt);

const opened = Layer.effect(
  Shelved,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its library');
    const given = yield* Shelf;
    const runtime = yield* Runtime.scoped(Items, {
      layer: Layer.succeed(Shelf, given),
    });
    const shownCache = new WeakMap<Row, Item>();
    const shown = (row: Row) => {
      const known = shownCache.get(row);
      if (known !== undefined) return known;
      const item = given.shown(row);
      shownCache.set(row, item);
      return item;
    };
    return {
      items: runtime.root,
      shelf: given,
      changes: runtime.changes.pipe(
        Stream.filter(({ root }) => root._tag !== 'Recovering'),
        Stream.map(({ root }) => listOf(shown, root.children.items)),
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
  const { shelf: given } = yield* Shelved;
  return listOf(given.shown, (yield* recovered).children.items);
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
  Effect.map(Shelved, ({ shelf: given }) => given.shown(row));

const reading = <A>(
  id: string,
  read: (given: Shelf['Service'], row: Row) => Effect.Effect<A>,
) =>
  Effect.flatMap(found(id), (row) =>
    Effect.flatMap(Shelved, ({ shelf: given }) => read(given, row)),
  );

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

export const libraryServer = <R extends KitServices<typeof LibraryPlugin>>(
  services: Layer.Layer<
    Downloader | Setup | Workshop | Ears | Judge | Pages,
    never,
    R
  >,
  given: ReadonlyArray<Check> = [],
) =>
  Plugin.server(LibraryPlugin, {
    checks: given,
    layer: opened.pipe(Layer.provideMerge(shelf), Layer.provideMerge(services)),
    handlers: {
      save_item: ({ url, kind, next, folder, want, trim }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const { items, shelf: given } = yield* Shelved;
          const row = given.drafted({
            id: crypto.randomUUID(),
            link,
            kind: kind ?? (isVideoLink(link) ? 'video' : 'bookmark'),
            want: want ?? 'ready',
            next: next ?? true,
            folder: yield* spelled(folder ?? null),
            choice: trim ?? 'light',
            now: yield* Clock.currentTimeMillis,
          });
          const id = yield* bounded(
            items.operations.save({ link: sameLink(link), row }),
          );
          return yield* id === row.id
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
        reading(id, (given, row) => given.transcript(row, version)),
      item_summary: ({ id }) => reading(id, (given, row) => given.summary(row)),
      item_cuts: ({ id }) => reading(id, (given, row) => given.cuts(row)),
      item_text: ({ id }) => reading(id, (given, row) => given.text(row)),
      item_notes: ({ id, file }) =>
        Effect.gen(function* () {
          const notes: Notes = yield* reading(id, (given, row) =>
            Effect.all({
              summary: given.summary(row),
              original: given.transcript(row, 'original'),
              trimmed: given.transcript(row, 'trimmed'),
              cuts: given.cuts(row),
              text: given.text(row),
            }),
          );
          if (!file) return { ...notes, url: null };
          const { shelf: given } = yield* Shelved;
          yield* Effect.flatMap(itemAt(id), (item) =>
            bounded(item.operations.share({ notes })),
          );
          return { ...notes, url: given.sharedUrl(id) };
        }),
      watch: () => Stream.unwrap(Effect.map(Shelved, ({ changes }) => changes)),
    },
  });

export default libraryServer(
  Layer.mergeAll(
    ytDlp,
    onPath,
    ffmpeg,
    sherpa(),
    claude,
    pagesOver((url, init) => globalThis.fetch(url, init)),
  ),
  checks,
);
