import { Clock, Effect, Result, Schema } from 'effect';
import { Block, type Summary, type Text } from '../../../../actions.ts';
import { askTwice, decodePageSummary, pagePrompt } from './edit/text.ts';
import { readJson, writeJson } from './json.ts';
import { filesOf, folderOf, type Library, pictureKept } from './library.ts';
import { Judge } from '../../judge/contract/index.ts';
import { type Page, Pages } from '../../pages/contract/index.ts';
import type { Reading, Row } from '../contract/index.ts';

const ENOUGH = 400;

const ASKED_MAX = 40_000;

const summaryPath = (id: string) => `${folderOf(id)}/summary.json`;

const textPath = (id: string) => `${folderOf(id)}/text.json`;

const Kept = Schema.Struct({ blocks: Schema.Array(Block) });

const Notes = Schema.Struct({
  overview: Schema.String,
  points: Schema.Array(Schema.String),
  why: Schema.NullOr(Schema.String),
});

type Notes = typeof Notes.Type;

const notesFor = (id: string) =>
  Effect.flatMap(filesOf, (files) =>
    readJson(files, summaryPath(id), Notes as Schema.Codec<Notes, unknown>),
  );

const textFor = (id: string) =>
  Effect.flatMap(filesOf, (files) =>
    readJson(
      files,
      textPath(id),
      Kept as Schema.Codec<typeof Kept.Type, unknown>,
    ),
  );

const none = (why: string): Notes => ({ overview: '', points: [], why });

const summed = (item: Row, page: Page) =>
  Effect.gen(function* () {
    if (page.why !== null) return none(page.why);
    const text = page.blocks.map((block) => block.text).join('\n');
    if (text.length < ENOUGH)
      return none('There was too little to read on this page to sum up.');
    const judge = yield* Judge;
    const answer = yield* askTwice(
      judge.ask,
      pagePrompt({
        title: item.title,
        site: item.source,
        text: text.slice(0, ASKED_MAX),
      }),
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

export const read = (row: Row, told: Reading) =>
  Effect.gen(function* () {
    const page = yield* Effect.flatMap(Pages, (pages) => pages.read(row.url));
    const change = {
      title: page.title ?? row.title,
      about: page.about ?? row.about,
      picture: page.picture ?? row.picture,
      framed: page.framed,
    };
    yield* told.known(change);
    yield* pictureKept(row.id, change.picture);
    const known = { ...row, ...change };
    const files = yield* filesOf;
    if (known.want !== 'summary' && page.blocks.length > 0)
      yield* Effect.ignore(
        writeJson(files, textPath(row.id), { blocks: page.blocks }),
      );
    const notes = yield* summed(known, page);
    const before = yield* notesFor(row.id);
    if (notes.why === null || before === null || before.why !== null)
      yield* Effect.ignore(writeJson(files, summaryPath(row.id), notes));
    yield* told.ended({
      state: 'ready',
      progress: 1,
      error: null,
      readyAt: yield* Clock.currentTimeMillis,
    });
  }).pipe(
    Effect.catchTag('PageAway', ({ why }) =>
      Effect.gen(function* () {
        const kept = yield* notesFor(row.id);
        yield* told.ended({
          state: kept === null ? 'failed' : 'ready',
          progress: kept === null ? 0 : 1,
          error: why,
        });
      }),
    ),
    Effect.catchDefect((defect) =>
      Effect.andThen(
        Effect.logError('Reading a page broke', defect),
        told.ended({ state: 'ready', progress: 1 }),
      ),
    ),
  );

export const textDropped = (id: string) =>
  Effect.flatMap(filesOf, (files) => Effect.ignore(files.remove(textPath(id))));

export const textOf = (item: Row): Effect.Effect<Text, never, Library> =>
  Effect.gen(function* () {
    const kept = item.want === 'summary' ? null : yield* textFor(item.id);
    const why =
      item.kind === 'video'
        ? 'This is a video; read its transcript.'
        : item.want === 'summary'
          ? 'Only its summary is kept.'
          : item.state === 'ready'
            ? 'This page has no text that could be kept.'
            : 'Its page is being read; the text comes in a moment.';
    return {
      id: item.id,
      ready: kept !== null,
      why: kept === null ? why : null,
      blocks: kept?.blocks ?? [],
    };
  });

export const pageSummaryOf = (
  item: Row,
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
