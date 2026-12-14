import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Item } from '../../../../actions.ts';
import type { Edit } from '../../../../tables.ts';
import { type Row, Shelf, ShelfFailed } from '../contract/index.ts';

const {
  fileUrl: _fileUrl,
  trimmedUrl: _trimmedUrl,
  pictureUrl: _pictureUrl,
  ...rowFields
} = Item.fields;

const Work = Schema.Literals(['works', 'holds', 'fails', 'breaks']);

const World = Schema.Struct({
  rows: Schema.Array(Schema.Struct(rowFields)),
  missing: Schema.Array(Schema.String),
  fetch: Work,
  trim: Work,
  arrange: Work,
  keep: Work,
  check: Work,
  fetched: Schema.Array(Schema.String),
  broken: Schema.Boolean,
});

type World = typeof World.Type;

type Ref = SubscriptionRef.SubscriptionRef<World>;

const NOTHING = 'The fake shelf keeps no notes.';

const video = (id: string, change: Partial<Row> = {}): Row => ({
  id,
  kind: 'video',
  want: 'download',
  url: `https://vimeo.com/${id}`,
  title: `Video ${id}`,
  source: 'vimeo.com',
  about: '',
  picture: null,
  framed: false,
  next: true,
  folder: null,
  placedAt: 1,
  watched: 0,
  savedAt: 1,
  readyAt: null,
  state: 'queued',
  progress: 0,
  error: null,
  duration: null,
  language: null,
  file: null,
  size: null,
  edit: null,
  ...change,
});

const asked = (askedAt: number): Edit => ({
  choice: 'light',
  state: 'queued',
  step: 'waiting',
  progress: 0,
  error: null,
  missing: null,
  file: null,
  size: null,
  length: null,
  cuts: null,
  askedAt,
});

export const leftDownloading = video('left', {
  state: 'downloading',
  progress: 0.4,
});

export const leftTrimming = video('trimmed', {
  want: 'ready',
  state: 'ready',
  progress: 1,
  file: 'items/trimmed/video.mp4',
  size: 10,
  readyAt: 1,
  edit: { ...asked(1), state: 'working', step: 'cutting', progress: 0.5 },
});

export const newVideo = (id: string, savedAt = 10) =>
  video(id, { savedAt, placedAt: savedAt });

const set = (change: Partial<World>) =>
  Fake.control(World, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...change })),
  );

const left = (rows: ReadonlyArray<Row>) =>
  Fake.control(World, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, rows })),
  );

const settled = (state: Ref, work: (now: World) => World['fetch']) =>
  Effect.map(
    Stream.runHead(
      Stream.filter(
        SubscriptionRef.changes(state),
        (now) => work(now) !== 'holds',
      ),
    ),
    (now) => (now._tag === 'None' ? 'works' : work(now.value)),
  );

const kept = (state: Ref, row: Row) =>
  SubscriptionRef.update(state, (now) => ({
    ...now,
    rows: [...now.rows.filter(({ id }) => id !== row.id), row],
  }));

export const shelfFake = Fake.make({
  name: 'shelf',
  state: World,
  initial: {
    rows: [],
    missing: [],
    fetch: 'works',
    trim: 'works',
    arrange: 'works',
    keep: 'works',
    check: 'works',
    fetched: [],
    broken: false,
  },
  controls: {
    LeftDownloading: left([leftDownloading]),
    LeftTrimming: left([leftTrimming]),
    LoadBreaks: set({ broken: true }),
    ToolsMissing: set({ missing: ['yt-dlp'] }),
    ToolsArrive: set({ missing: [] }),
    FetchHolds: set({ fetch: 'holds' }),
    FetchGoesOn: set({ fetch: 'works' }),
    FetchFails: set({ fetch: 'fails' }),
    FetchBreaks: set({ fetch: 'breaks' }),
    TrimHolds: set({ trim: 'holds' }),
    TrimGoesOn: set({ trim: 'works' }),
    TrimBreaks: set({ trim: 'breaks' }),
    ArrangeHolds: set({ arrange: 'holds' }),
    ArrangeGoesOn: set({ arrange: 'works' }),
    KeepFails: set({ keep: 'fails' }),
    KeepGoesOn: set({ keep: 'works' }),
    CheckBreaks: set({ check: 'breaks' }),
  },
  layer: (state) =>
    Layer.succeed(Shelf, {
      load: Effect.flatMap(SubscriptionRef.get(state), ({ rows, broken }) =>
        broken
          ? Effect.die(new Error('The database would not open'))
          : Effect.succeed(rows),
      ),
      keep: (row) =>
        Effect.flatMap(SubscriptionRef.get(state), ({ keep }) =>
          keep === 'fails'
            ? Effect.fail(new ShelfFailed({ why: 'The disk is full' }))
            : kept(state, row),
        ),
      forget: (id) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          rows: now.rows.filter((row) => row.id !== id),
        })),
      share: () => Effect.void,
      missing: Effect.flatMap(
        SubscriptionRef.get(state),
        ({ missing, check }) =>
          check === 'breaks'
            ? Effect.die(new Error('which would not run'))
            : Effect.succeed(missing),
      ),
      install: (missing) => `brew install ${missing.join(' ')}`,
      said: () => Effect.void,
      fetch: (row, told) =>
        Effect.gen(function* () {
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            fetched: [...now.fetched, row.id],
          }));
          yield* told.started;
          yield* told.described({ title: `A video at ${row.url}` });
          yield* told.progressed(0.5);
          const work = yield* settled(state, ({ fetch }) => fetch);
          if (work === 'breaks')
            return yield* Effect.die(new Error('yt-dlp broke'));
          if (work === 'fails') return yield* told.failed('Video unavailable');
          yield* told.downloaded({
            file: `items/${row.id}/video.mp4`,
            size: 10,
            readyAt: 2,
          });
        }),
      read: (_, told) =>
        Effect.andThen(
          told.known({ title: 'A page worth reading' }),
          told.ended({ state: 'ready', progress: 1 }),
        ),
      trim: (row, told) =>
        Effect.gen(function* () {
          yield* told.stepped({
            state: 'working',
            step: 'cutting',
            progress: 0.5,
          });
          const work = yield* settled(state, ({ trim }) => trim);
          if (work === 'breaks')
            return yield* Effect.die(new Error('ffmpeg broke'));
          if (row.edit === null) return;
          yield* told.ended({
            edit: {
              ...row.edit,
              state: work === 'fails' ? 'failed' : 'ready',
              step: 'summing',
              progress: 1,
              error: work === 'fails' ? 'Cutting failed' : null,
              file: work === 'fails' ? null : `items/${row.id}/trimmed.mp4`,
            },
          });
        }),
      arrange: (row, ask) =>
        Effect.as(
          settled(state, ({ arrange }) => arrange),
          ask._tag === 'Retry'
            ? { ...row, state: 'queued', progress: 0, error: null }
            : ask._tag === 'Trim'
              ? { ...row, want: 'ready', edit: asked(row.savedAt + 1) }
              : ask._tag === 'Cancel'
                ? { ...row, want: 'download', edit: null }
                : { ...row, want: ask.want },
        ),
      drafted: ({ id, link, kind, want, next, folder, now }) => ({
        ...video(id),
        kind,
        want,
        url: link,
        title: link,
        source: link,
        next,
        folder,
        placedAt: now,
        savedAt: now,
      }),
      shown: (row) => ({
        ...row,
        fileUrl: null,
        trimmedUrl: null,
        pictureUrl: null,
      }),
      transcript: (row, version) =>
        Effect.succeed({
          id: row.id,
          version: version ?? 'original',
          ready: false,
          why: NOTHING,
          language: row.language,
          lines: [],
        }),
      summary: (row) =>
        Effect.succeed({
          id: row.id,
          ready: false,
          why: NOTHING,
          overview: '',
          points: [],
          chapters: [],
        }),
      cuts: (row) => Effect.succeed({ id: row.id, ready: false, cuts: [] }),
      text: (row) =>
        Effect.succeed({ id: row.id, ready: false, why: NOTHING, blocks: [] }),
      sharedUrl: (id) => `items/${id}/notes.json`,
    }),
});
