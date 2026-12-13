import {
  Clock,
  Context,
  Data,
  Effect,
  Exit,
  Fiber,
  Layer,
  Ref,
  Result,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import {
  Cut as Gone,
  type Cuts,
  type Item,
  Line,
  type Summary,
  type Transcript,
} from '../../actions.ts';
import { type Choice, Edit, type EditStep, type Want } from '../../tables.ts';
import {
  askTwice,
  chunks,
  type Cut,
  cutPrompt,
  cutsAt,
  decodeCuts,
  decodeSummary,
  Found,
  levelsOf,
  pieces,
  plan,
  quietestBetween,
  sentences,
  soundsEnglish,
  summaryPrompt,
  toFloat,
  trimmed,
  type Word,
} from './edit/index.ts';
import {
  edited,
  fetchAgain,
  fileOf,
  folderOf,
  found,
  inTurn,
  Library,
  listed,
  mediaDropped,
} from './library.ts';
import { readJson, writeJson } from './json.ts';
import {
  Ears,
  Judge,
  type JudgeAway,
  type Probe,
  type Rendered,
  SOUND_RATE,
  Workshop,
} from './services.ts';

const LANGUAGES: Readonly<Record<string, string>> = {
  de: 'German',
  es: 'Spanish',
  fr: 'French',
  hi: 'Hindi',
  it: 'Italian',
  ja: 'Japanese',
  ko: 'Korean',
  pt: 'Portuguese',
  ru: 'Russian',
  te: 'Telugu',
  ta: 'Tamil',
  zh: 'Chinese',
  ar: 'Arabic',
  nl: 'Dutch',
  tr: 'Turkish',
};

export const wordsOf = (id: string) => `${folderOf(id)}/words.json`;

export const notesOf = (id: string) => `${folderOf(id)}/trim.json`;

export const cutsOf = (id: string) => `${folderOf(id)}/cuts.json`;

export const trimmedOf = (id: string, askedAt: number) =>
  `${folderOf(id)}/trimmed-${askedAt}.mp4`;

const Judged = Schema.Struct({ cuts: Schema.Array(Found) });

const Mark = Schema.Struct({
  text: Schema.String,
  at: Schema.Finite,
  atOriginal: Schema.Finite,
});

const Heard = Schema.Struct({
  words: Schema.Array(
    Schema.Struct({
      text: Schema.String,
      start: Schema.Finite,
      end: Schema.Finite,
    }),
  ),
});

const Notes = Schema.Struct({
  edit: Edit,
  lines: Schema.Array(Line),
  removed: Schema.optionalKey(Schema.Array(Gone)),
  summary: Schema.NullOr(
    Schema.Struct({
      overview: Schema.String,
      points: Schema.Array(Mark),
      chapters: Schema.Array(Mark),
    }),
  ),
  why: Schema.NullOr(Schema.String),
});

type Notes = typeof Notes.Type;

class Refused extends Data.TaggedError('Refused')<{
  readonly why: string;
}> {}

interface Running {
  readonly id: string;
  readonly fiber: Fiber.Fiber<void, unknown>;
}

export class Editor extends Context.Service<
  Editor,
  { readonly running: Ref.Ref<Running | null> }
>()('Library/server/Editor') {}

const filesOf = Effect.map(Library, ({ files }) => files);

export const notesFor = (id: string) =>
  Effect.flatMap(filesOf, (files) =>
    readJson(files, notesOf(id), Notes as Schema.Codec<Notes, unknown>),
  );

export const heardFor = (id: string) =>
  Effect.flatMap(filesOf, (files) =>
    Effect.map(
      readJson(
        files,
        wordsOf(id),
        Heard as Schema.Codec<typeof Heard.Type, unknown>,
      ),
      (heard) => heard?.words ?? null,
    ),
  );

const editOf = (id: string) => Effect.map(found(id), (video) => video.edit);

const changed = (id: string, change: Partial<Edit>) =>
  Effect.gen(function* () {
    const now = yield* editOf(id);
    if (now === null) return;
    yield* edited(id, { edit: { ...now, ...change } });
  }).pipe(Effect.catchTag('ItemNotFound', () => Effect.void));

const failed = (id: string, why: string) =>
  Effect.gen(function* () {
    const before = yield* notesFor(id);
    yield* changed(
      id,
      before === null
        ? { state: 'failed', error: why }
        : { ...before.edit, error: why },
    );
  });

const STEP_WORDS: Readonly<Record<EditStep, string>> = {
  waiting: 'waits for its download',
  model: 'getting the speech model',
  listening: 'listening',
  judging: 'looking for ads and filler talk',
  cutting: 'cutting',
  summing: 'writing the summary',
};

type Stepping =
  | Effect.Services<ReturnType<typeof changed>>
  | Effect.Services<ReturnType<typeof Plugin.status>>;

const stepper = (video: Item) =>
  Effect.map(Effect.context<Stepping>(), (context) => {
    let shown = -1;
    let current: EditStep | null = null;
    return (step: EditStep, fraction: number): Effect.Effect<void> => {
      const percent = Math.floor(Math.min(1, Math.max(0, fraction)) * 100);
      if (step === current && percent === shown) return Effect.void;
      current = step;
      shown = percent;
      return Effect.andThen(
        changed(video.id, { step, progress: percent / 100 }),
        Plugin.status(
          `${video.want === 'summary' ? 'Summing up' : 'Trimming'} ${video.title}: ${STEP_WORDS[step]} ${percent}%`,
        ),
      ).pipe(Effect.provideContext(context));
    };
  });

type Step = Effect.Success<ReturnType<typeof stepper>>;

interface Sound {
  readonly file: string;
  readonly pcm: Int16Array;
  readonly probe: Probe;
}

const notEnglish = (language: string | null) => {
  if (language === null) return null;
  const code = language.toLowerCase().split(/[-_]/)[0]!;
  if (code === 'en') return null;
  const name = LANGUAGES[code];
  return `This video is in ${name ?? `another language (${language})`}. Only English works for now.`;
};

const missingClaude = (away: JudgeAway, choice: Choice) =>
  choice === 'fillers'
    ? `Claude couldn’t help (${away.why}), so there is no summary. Fillers were still trimmed.`
    : `Claude couldn’t help (${away.why}), so ads and filler talk stayed in and there is no summary. Pauses and fillers were still trimmed.`;

const heard = (video: Item, pcm: Int16Array, audioStart: number, step: Step) =>
  Effect.gen(function* () {
    const ears = yield* Ears;
    if (!(yield* ears.ready)) {
      yield* step('model', 0);
      yield* ears.install((fraction) => step('model', fraction ?? 0));
    }
    yield* step('listening', 0.1);
    const flat = levelsOf(pcm, SOUND_RATE, 0);
    const duration = pcm.length / SOUND_RATE;
    const parts = pieces(duration, (from, to) =>
      quietestBetween(flat, from, to),
    );
    const listener = yield* ears.listen;
    const words: Array<Word> = [];
    for (const [index, part] of parts.entries()) {
      const heardWords = yield* listener.hear(
        toFloat(
          pcm.subarray(
            Math.round(part.start * SOUND_RATE),
            Math.round(part.end * SOUND_RATE),
          ),
        ),
      );
      const start = part.start + audioStart;
      const end = part.end + audioStart;
      for (const word of heardWords)
        if (word.text.trim() !== '')
          words.push({
            text: word.text.trim(),
            start: Math.min(end, Math.max(start, start + word.start)),
            end: Math.min(end, Math.max(start, start + word.end)),
          });
      yield* step('listening', 0.1 + (0.9 * (index + 1)) / parts.length);
    }
    const files = yield* filesOf;
    yield* writeJson(files, wordsOf(video.id), { words });
    return words;
  }).pipe(Effect.scoped);

const judged = (video: Item, all: ReturnType<typeof sentences>) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    const before = yield* readJson(
      files,
      cutsOf(video.id),
      Judged as Schema.Codec<typeof Judged.Type, unknown>,
    );
    if (before !== null) return before.cuts;
    const judge = yield* Judge;
    const about = {
      title: video.title,
      channel: video.source,
    };
    const parts = chunks(all.length);
    const found: Array<Found> = [];
    let whole = true;
    for (const [index, part] of parts.entries()) {
      const answer = yield* askTwice(
        judge.ask,
        cutPrompt({
          about,
          sentences: all.slice(part.from - 1, part.to),
          part:
            parts.length === 1
              ? null
              : { index: index + 1, count: parts.length },
        }),
        decodeCuts(part.from, part.to),
      );
      if (Result.isSuccess(answer)) found.push(...answer.success);
      else whole = false;
    }
    if (whole) yield* writeJson(files, cutsOf(video.id), { cuts: found });
    return found;
  });

const summed = (video: Item, short: ReturnType<typeof trimmed>) =>
  Effect.gen(function* () {
    if (short.length === 0) return null;
    const judge = yield* Judge;
    const answer = yield* askTwice(
      judge.ask,
      summaryPrompt({
        about: {
          title: video.title,
          channel: video.source,
        },
        sentences: short,
      }),
      decodeSummary(short.length),
    );
    if (Result.isFailure(answer)) return null;
    const at = (sentence: number) => {
      const line = short[sentence - 1]!;
      return { at: line.start, atOriginal: line.original };
    };
    return {
      overview: answer.success.overview,
      points: answer.success.points.map((point) => ({
        text: point.text,
        ...at(point.sentence),
      })),
      chapters: answer.success.chapters
        .map((chapter) => ({ text: chapter.title, ...at(chapter.sentence) }))
        .sort((a, b) => a.at - b.at),
    };
  });

const asked = (choice: Choice, askedAt: number): Edit => ({
  choice,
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

export const firstEdit = (want: Want, choice: Choice, askedAt: number) =>
  want === 'download' ? null : asked(choice, askedAt);

const listened = (video: Item, step: Step) =>
  Effect.gen(function* () {
    const workshop = yield* Workshop;
    const refused = notEnglish(video.language);
    if (refused !== null) return yield* new Refused({ why: refused });
    const cached = yield* heardFor(video.id);
    if (cached !== null && video.want === 'summary')
      return { words: cached, sound: null };
    const { file } = video;
    if (file === null)
      return yield* new Refused({ why: 'There is no download to listen to.' });
    const probe = yield* workshop.probe(file);
    if (!probe.hasSound)
      return yield* new Refused({
        why: 'This video has no sound, so there is nothing to listen to.',
      });
    const pcm = yield* workshop.sound(file, (fraction) =>
      step('listening', cached === null ? fraction * 0.1 : fraction),
    );
    const words = cached ?? (yield* heard(video, pcm, probe.audioStart, step));
    if (words.length === 0)
      return yield* new Refused({ why: 'No speech was heard in this video.' });
    if (!soundsEnglish(words))
      return yield* new Refused({
        why: 'This video doesn’t sound like English. Only English works for now.',
      });
    return { words, sound: { file, pcm, probe } };
  });

const UNREADABLE = 'Claude’s summary could not be read.';

const linesOf = (lines: ReadonlyArray<typeof Line.Type>) =>
  lines.map(({ start, end, text }) => ({ start, end, text }));

const whole = (all: ReturnType<typeof sentences>): ReturnType<typeof trimmed> =>
  all.map(({ n, start, end, text }) => ({
    n,
    start,
    end,
    text,
    original: start,
  }));

const shortsOf = (id: string) =>
  Effect.flatMap(filesOf, (files) =>
    Effect.map(
      Effect.orElseSucceed(files.list(folderOf(id)), () => []),
      (paths) => paths.filter((path) => path.includes('/trimmed-')),
    ),
  );

const shortsDropped = (id: string, but: string | null = null) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    for (const path of yield* shortsOf(id))
      if (path !== but) yield* Effect.ignore(files.remove(path));
  });

const onlySummed = (video: Item, words: ReadonlyArray<Word>, step: Step) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    const now = yield* editOf(video.id);
    if (now === null) return;
    yield* step('summing', 0);
    const lines = whole(sentences(words));
    const summary = yield* summed(video, lines).pipe(
      Effect.catchTag(
        'JudgeAway',
        ({ why }) =>
          new Refused({
            why: `Claude couldn’t help, so there is no summary. ${why}`,
          }),
      ),
    );
    if (summary === null) return yield* new Refused({ why: UNREADABLE });
    const done: Edit = { ...now, state: 'ready', progress: 1, error: null };
    yield* Effect.uninterruptible(
      Effect.gen(function* () {
        yield* writeJson(files, notesOf(video.id), {
          edit: done,
          lines: linesOf(lines),
          removed: [],
          summary,
          why: null,
        } satisfies Notes);
        yield* edited(video.id, { edit: done, file: null, size: null });
        yield* mediaDropped(video.id);
        yield* shortsDropped(video.id);
      }),
    );
  });

const WORTH_CUTTING = 0.03;

const shortened = (
  video: Item,
  choice: Choice,
  words: ReadonlyArray<Word>,
  { file, pcm, probe }: Sound,
  step: Step,
) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    const workshop = yield* Workshop;
    const now = yield* editOf(video.id);
    const askedAt = now?.askedAt ?? (yield* Clock.currentTimeMillis);
    const before = yield* notesFor(video.id);
    const all = sentences(words);
    let missing: string | null = null;
    let cuts: ReadonlyArray<Cut> = [];
    if (choice !== 'fillers') {
      yield* step('judging', 0);
      cuts = yield* judged(video, all).pipe(
        Effect.map((found) => cutsAt(found, choice)),
        Effect.catchTag('JudgeAway', (away) =>
          Effect.sync(() => {
            missing = missingClaude(away, choice);
            return [];
          }),
        ),
      );
    }
    const made = plan({
      words,
      sentences: all,
      cuts,
      levels: levelsOf(pcm, SOUND_RATE, probe.audioStart),
      choice,
      duration: probe.duration,
      fps: probe.fps,
      origin: probe.videoStart,
    });
    if (made.kept.length === 0)
      return yield* new Refused({
        why: 'The trim would keep nothing of this video.',
      });
    const tight = probe.duration - made.length < probe.duration * WORTH_CUTTING;
    const lines = tight ? whole(all) : trimmed(words, all, made.kept);
    const summing =
      missing === null
        ? summed(video, lines).pipe(
            Effect.map((summary) => ({
              summary,
              why: summary === null ? UNREADABLE : null,
            })),
            Effect.catchTag('JudgeAway', (away) =>
              Effect.sync(() => {
                missing = missingClaude(away, choice);
                return { summary: null, why: missing };
              }),
            ),
          )
        : Effect.succeed({ summary: null, why: missing });
    const out = trimmedOf(video.id, askedAt);
    const old = before?.edit.file ?? null;
    const cutting = tight
      ? Effect.as(step('summing', 0), null)
      : Effect.tap(
          workshop.render({ file, out, plan: made, probe }, (fraction) =>
            step('cutting', fraction),
          ),
          () => step('summing', 0),
        );
    const keep = (
      rendered: Rendered | null,
      notes: Pick<Notes, 'summary' | 'why'>,
    ) =>
      Effect.gen(function* () {
        const done: Edit = {
          choice,
          state: 'ready',
          step: 'summing',
          progress: 1,
          error: null,
          missing,
          file: rendered === null ? null : out,
          size: rendered?.size ?? null,
          length: rendered?.probe.duration ?? null,
          cuts: tight ? 0 : made.removed.length,
          askedAt,
        };
        yield* writeJson(files, notesOf(video.id), {
          edit: done,
          lines: linesOf(lines),
          removed: tight
            ? []
            : made.removed.map(({ start, end, kind, reason, text }) => ({
                start,
                end,
                kind,
                reason: reason ?? null,
                text: text ?? null,
              })),
          ...notes,
        } satisfies Notes);
        yield* edited(video.id, { edit: done });
        yield* shortsDropped(video.id, done.file);
      });
    if (!tight) yield* step('cutting', 0);
    yield* Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(
        restore(Effect.all([cutting, summing], { concurrency: 2 })),
        ([rendered, notes]) => keep(rendered, notes),
      ).pipe(
        Effect.onExit((exit) =>
          Exit.isSuccess(exit) || out === old
            ? Effect.void
            : Effect.ignore(files.remove(out)),
        ),
      ),
    );
  });

const trim = (video: Item, choice: Choice) =>
  Effect.gen(function* () {
    const step = yield* stepper(video);
    yield* changed(video.id, {
      state: 'working',
      error: null,
      missing: null,
      file: null,
      size: null,
      length: null,
      cuts: null,
    });
    yield* step('listening', 0);
    const { words, sound } = yield* listened(video, step);
    yield* sound === null || video.want === 'summary'
      ? onlySummed(video, words, step)
      : shortened(video, choice, words, sound, step);
  }).pipe(
    Effect.catchTags({
      Refused: ({ why }) => failed(video.id, why),
      WorkFailed: ({ why }) => failed(video.id, why),
      SpeechFailed: ({ why }) =>
        failed(video.id, `Speech to text failed: ${why}`),
      FileFailed: ({ why }) =>
        failed(video.id, `A file could not be kept: ${why}`),
    }),
    Effect.catchDefect((defect) =>
      Effect.andThen(
        Effect.logError('A trim broke', defect),
        failed(video.id, 'Something broke on this video. Try it again.'),
      ),
    ),
    Effect.asVoid,
  );

const nextOf = (videos: ReadonlyArray<Item>) =>
  [...videos]
    .filter(({ edit }) => edit?.state === 'queued')
    .sort((a, b) => a.edit!.askedAt - b.edit!.askedAt);

const changedFrom = (seen: ReadonlyArray<Item>) =>
  Effect.flatMap(Library, ({ list }) =>
    Stream.runHead(
      Stream.filter(SubscriptionRef.changes(list), (now) => now !== seen),
    ),
  );

const started = Effect.gen(function* () {
  const { running } = yield* Editor;
  const waiting = nextOf(yield* listed);
  for (const video of waiting) {
    if (video.state === 'failed') {
      yield* changed(video.id, {
        state: 'failed',
        error: 'The download failed.',
      });
      continue;
    }
    if (video.state !== 'ready') {
      if (video.edit?.step !== 'waiting')
        yield* changed(video.id, { step: 'waiting' });
      continue;
    }
    const fiber = yield* Effect.forkChild(trim(video, video.edit!.choice));
    yield* Ref.set(running, { id: video.id, fiber });
    return fiber;
  }
  return yield* listed;
});

const once = Effect.gen(function* () {
  const { running } = yield* Editor;
  const next = yield* inTurn(started);
  if (!Fiber.isFiber(next)) return yield* Effect.asVoid(changedFrom(next));
  yield* Fiber.await(next);
  yield* Ref.set(running, null);
  yield* Plugin.status('Ready');
});

export const stopped = (id: string) =>
  Effect.gen(function* () {
    const { running } = yield* Editor;
    const now = yield* Ref.get(running);
    if (now !== null && now.id === id) yield* Fiber.interrupt(now.fiber);
  });

const toSummary = (video: Item, choice: Choice) =>
  Effect.gen(function* () {
    const { id } = video;
    const files = yield* filesOf;
    const notes = yield* notesFor(id);
    const gone = { file: null, size: null, length: null, cuts: null } as const;
    const ready = { state: 'ready', progress: 1, error: null } as const;
    if (notes !== null && notes.summary !== null) {
      const edit: Edit = { ...notes.edit, ...gone, error: null, missing: null };
      yield* Effect.orDie(
        writeJson(files, notesOf(id), { ...notes, edit, removed: [] }),
      );
      yield* mediaDropped(id);
      yield* shortsDropped(id);
      return yield* edited(id, {
        ...ready,
        want: 'summary',
        edit,
        file: null,
        size: null,
      });
    }
    const change = {
      want: 'summary',
      edit: asked(choice, yield* Clock.currentTimeMillis),
    } as const;
    yield* shortsDropped(id);
    yield* Effect.ignore(files.remove(notesOf(id)));
    if (video.file !== null) return yield* edited(id, { ...change, ...ready });
    if ((yield* heardFor(id)) === null) return yield* fetchAgain(id, change);
    yield* mediaDropped(id);
    return yield* edited(id, { ...change, ...ready });
  });

const toVideo = (video: Item, want: 'ready' | 'download', choice: Choice) =>
  Effect.gen(function* () {
    const { id } = video;
    const change = {
      want,
      edit: firstEdit(want, choice, yield* Clock.currentTimeMillis),
    };
    if (want === 'download') {
      const files = yield* filesOf;
      yield* shortsDropped(id);
      yield* Effect.ignore(files.remove(notesOf(id)));
    }
    const coming =
      video.want !== 'summary' &&
      (video.state === 'queued' || video.state === 'downloading');
    return yield* coming || video.file === fileOf(id)
      ? edited(id, change)
      : fetchAgain(id, change);
  });

export const arranged = (id: string, want: Want, choice: Choice) =>
  Effect.gen(function* () {
    yield* found(id);
    yield* stopped(id);
    const video = yield* found(id);
    return yield* want === 'summary'
      ? toSummary(video, choice)
      : toVideo(video, want, choice);
  });

export const cancelled = (id: string) =>
  Effect.gen(function* () {
    const { edit } = yield* found(id);
    if (edit === null || edit.state === 'ready') return yield* found(id);
    yield* stopped(id);
    const { want } = yield* found(id);
    const notes = yield* notesFor(id);
    if (notes !== null) return yield* edited(id, { edit: notes.edit });
    return yield* edited(
      id,
      want === 'summary'
        ? { edit: { ...edit, state: 'failed', error: 'It was stopped.' } }
        : { want: 'download', edit: null },
    );
  });

export const transcriptOf = (
  id: string,
  version: 'original' | 'trimmed' | undefined,
): Effect.Effect<Transcript, never, Library> =>
  Effect.gen(function* () {
    const video = yield* Effect.orDie(found(id));
    const ready = video.edit?.state === 'ready' && video.edit.file !== null;
    const which = version ?? (ready ? 'trimmed' : 'original');
    const language = video.language;
    const none = (why: string): Transcript => ({
      id,
      version: which,
      ready: false,
      why,
      language,
      lines: [],
    });
    if (which === 'trimmed') {
      const notes = ready ? yield* notesFor(id) : null;
      return notes === null
        ? none('There is no short version of it.')
        : {
            id,
            version: which,
            ready: true,
            why: null,
            language,
            lines: notes.lines,
          };
    }
    const words = yield* heardFor(id);
    return words === null
      ? none('It has not been listened to yet.')
      : {
          id,
          version: which,
          ready: true,
          why: null,
          language,
          lines: sentences(words).map(({ start, end, text }) => ({
            start,
            end,
            text,
          })),
        };
  });

export const summaryOf = (id: string): Effect.Effect<Summary, never, Library> =>
  Effect.gen(function* () {
    const video = yield* Effect.orDie(found(id));
    const notes = yield* notesFor(id);
    if (notes === null || notes.summary === null)
      return {
        id,
        ready: false,
        why:
          notes?.why ??
          (video.edit?.state === 'working' || video.edit?.state === 'queued'
            ? 'The summary comes once it is done.'
            : video.edit?.state === 'failed'
              ? 'It stopped before there was a summary.'
              : 'Only the video is kept, so there is no summary.'),
        overview: '',
        points: [],
        chapters: [],
      };
    return { id, ready: true, why: null, ...notes.summary };
  });

export const cutsFor = (id: string): Effect.Effect<Cuts, never, Library> =>
  Effect.gen(function* () {
    const video = yield* Effect.orDie(found(id));
    const notes = video.edit?.state === 'ready' ? yield* notesFor(id) : null;
    return {
      id,
      ready: notes?.removed !== undefined,
      cuts: notes?.removed ?? [],
    };
  });

export const editing = Layer.effect(
  Editor,
  Effect.gen(function* () {
    const editor = { running: yield* Ref.make<Running | null>(null) };
    yield* Effect.forkScoped(
      Effect.forever(once).pipe(Effect.provideService(Editor, editor)),
    );
    return editor;
  }),
);
