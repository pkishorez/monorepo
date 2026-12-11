import {
  Clock,
  Context,
  Effect,
  FiberMap,
  Layer,
  Result,
  Schema,
  Semaphore,
} from 'effect';
import type { Item, Summary } from '../actions.ts';
import { askTwice, decodePageSummary, pagePrompt } from './edit/index.ts';
import { readJson, writeJson } from './json.ts';
import { edited, folderOf, found, Library, listed } from './library.ts';
import { Judge, type Page, Pages } from './services.ts';

const AT_ONCE = 2;

const ENOUGH = 400;

const summaryPath = (id: string) => `${folderOf(id)}/summary.json`;

const Notes = Schema.Struct({
  overview: Schema.String,
  points: Schema.Array(Schema.String),
  why: Schema.NullOr(Schema.String),
});

type Notes = typeof Notes.Type;

export class Reader extends Context.Service<
  Reader,
  {
    readonly reading: FiberMap.FiberMap<string>;
    readonly turns: Semaphore.Semaphore;
  }
>()('Library/server/Reader') {}

const notesFor = (id: string) =>
  Effect.flatMap(Library, ({ files }) =>
    readJson(files, summaryPath(id), Notes as Schema.Codec<Notes, unknown>),
  );

const none = (why: string): Notes => ({ overview: '', points: [], why });

const summed = (item: Item, page: Page) =>
  Effect.gen(function* () {
    if (page.text.length < ENOUGH)
      return none('There was too little to read on this page to sum up.');
    const judge = yield* Judge;
    const answer = yield* askTwice(
      judge.ask,
      pagePrompt({ title: item.title, site: item.source, text: page.text }),
      decodePageSummary,
    );
    return Result.isSuccess(answer)
      ? { ...answer.success, why: null }
      : none('Claude’s summary could not be read.');
  }).pipe(
    Effect.catchTag('JudgeAway', ({ why }) =>
      Effect.succeed(
        none(`Claude couldn’t help, so there is no summary. ${why}`),
      ),
    ),
  );

const read = (id: string) =>
  Effect.gen(function* () {
    const item = yield* found(id);
    const page = yield* Effect.flatMap(Pages, (pages) => pages.read(item.url));
    const known = yield* edited(id, {
      title: page.title ?? item.title,
      about: page.about ?? item.about,
      picture: page.picture ?? item.picture,
    });
    const notes = yield* summed(known, page);
    const before = yield* notesFor(id);
    if (notes.why === null || before === null || before.why !== null) {
      const { files } = yield* Library;
      yield* Effect.ignore(writeJson(files, summaryPath(id), notes));
    }
    yield* edited(id, {
      state: 'ready',
      progress: 1,
      error: null,
      readyAt: yield* Clock.currentTimeMillis,
    });
  }).pipe(
    Effect.catchTag('PageAway', ({ why }) =>
      Effect.gen(function* () {
        const kept = yield* notesFor(id);
        yield* edited(id, {
          state: kept === null ? 'failed' : 'ready',
          progress: kept === null ? 0 : 1,
          error: kept === null ? why : null,
        });
      }),
    ),
    Effect.catchTag('ItemNotFound', () => Effect.void),
    Effect.catchDefect((defect) =>
      Effect.andThen(
        Effect.logError('Reading a page broke', defect),
        Effect.ignore(edited(id, { state: 'ready', progress: 1 })),
      ),
    ),
  );

export const readLater = (id: string) =>
  Effect.flatMap(Reader, ({ reading, turns }) =>
    Effect.asVoid(FiberMap.run(reading, id, turns.withPermits(1)(read(id)))),
  );

export const unread = (id: string) =>
  Effect.flatMap(Reader, ({ reading }) => FiberMap.remove(reading, id));

export const pageSummaryOf = (
  item: Item,
): Effect.Effect<Summary, never, Library> =>
  Effect.gen(function* () {
    const notes = item.state === 'ready' ? yield* notesFor(item.id) : null;
    const why =
      notes === null
        ? item.state === 'ready'
          ? 'There is no summary of this page.'
          : 'Its page is being read; the summary comes in a moment.'
        : notes.why;
    return {
      id: item.id,
      ready: notes !== null && notes.why === null,
      why,
      overview: notes?.overview ?? '',
      points: (notes?.points ?? []).map((text) => ({
        text,
        at: null,
        atOriginal: null,
      })),
      chapters: [],
    };
  });

export const reading = Layer.effect(
  Reader,
  Effect.gen(function* () {
    const reader = {
      reading: yield* FiberMap.make<string>(),
      turns: yield* Semaphore.make(AT_ONCE),
    };
    const left = (yield* listed).filter(
      ({ kind, state }) => kind === 'bookmark' && state !== 'ready',
    );
    yield* Effect.forEach(left, ({ id }) => readLater(id), {
      discard: true,
    }).pipe(Effect.provideService(Reader, reader));
    return reader;
  }),
);
