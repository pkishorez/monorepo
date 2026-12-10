import {
  Clock,
  Context,
  Data,
  Effect,
  Exit,
  Fiber,
  Layer,
  Option,
  Ref,
  Result,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { type FilesService, Plugin } from '@kestack/connect-plugin/server';
import { Line, type Summary, type Transcript, type Video } from '../actions.ts';
import { type Choice, Edit, type EditStep } from '../tables.ts';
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
import { edited, found, Library, listed } from './library.ts';
import {
  Ears,
  Judge,
  type JudgeAway,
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

export const wordsOf = (id: string) => `videos/${id}/words.json`;

export const notesOf = (id: string) => `videos/${id}/trim.json`;

export const cutsOf = (id: string) => `videos/${id}/cuts.json`;

export const trimmedOf = (id: string, askedAt: number) =>
  `videos/${id}/trimmed-${askedAt}.mp4`;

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
>()('Video/server/Editor') {}

const readJson = <A>(
  files: FilesService,
  path: string,
  schema: Schema.Codec<A, unknown>,
) =>
  Stream.runCollect(files.read(path)).pipe(
    Effect.map((chunks) => {
      const all = Array.from(chunks);
      const bytes = new Uint8Array(
        all.reduce((sum, each) => sum + each.length, 0),
      );
      let at = 0;
      for (const chunk of all) {
        bytes.set(chunk, at);
        at += chunk.length;
      }
      return new TextDecoder().decode(bytes);
    }),
    Effect.flatMap((text) =>
      Effect.try({ try: () => JSON.parse(text) as unknown, catch: () => null }),
    ),
    Effect.flatMap((json) => Schema.decodeUnknownEffect(schema)(json)),
    Effect.option,
    Effect.map(Option.getOrNull),
  );

const writeJson = (files: FilesService, path: string, value: unknown) =>
  files.write(path, new TextEncoder().encode(JSON.stringify(value)));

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

const editOf = (id: string) =>
  Effect.map(found(id), (video) => video.edit ?? null);

const changed = (id: string, change: Partial<Edit>) =>
  Effect.gen(function* () {
    const now = yield* editOf(id);
    if (now === null) return;
    yield* edited(id, { edit: { ...now, ...change } });
  }).pipe(Effect.catchTag('VideoNotFound', () => Effect.void));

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

const stepper = (video: Video) =>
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
          `Trimming ${video.title ?? 'a video'}: ${STEP_WORDS[step]} ${percent}%`,
        ),
      ).pipe(Effect.provideContext(context));
    };
  });

type Step = Effect.Success<ReturnType<typeof stepper>>;

const notEnglish = (language: string | null) => {
  if (language === null) return null;
  const code = language.toLowerCase().split(/[-_]/)[0]!;
  if (code === 'en') return null;
  const name = LANGUAGES[code];
  return `This video is in ${name ?? `another language (${language})`}. Trimming hears only English for now.`;
};

const missingClaude = (away: JudgeAway, choice: Choice) =>
  choice === 'fillers'
    ? `Claude couldn’t help (${away.why}), so there is no summary. Fillers were still trimmed.`
    : `Claude couldn’t help (${away.why}), so ads and filler talk stayed in and there is no summary. Pauses and fillers were still trimmed.`;

const heard = (video: Video, pcm: Int16Array, audioStart: number, step: Step) =>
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

const judged = (video: Video, all: ReturnType<typeof sentences>) =>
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
      title: video.title ?? video.url,
      channel: video.channel ?? '',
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

const summed = (video: Video, short: ReturnType<typeof trimmed>) =>
  Effect.gen(function* () {
    if (short.length === 0) return null;
    const judge = yield* Judge;
    const answer = yield* askTwice(
      judge.ask,
      summaryPrompt({
        about: {
          title: video.title ?? video.url,
          channel: video.channel ?? '',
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

const trim = (video: Video, choice: Choice) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    const workshop = yield* Workshop;
    const step = yield* stepper(video);
    const askedAt =
      (yield* editOf(video.id))?.askedAt ?? (yield* Clock.currentTimeMillis);
    const before = yield* notesFor(video.id);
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
    const refused = notEnglish(video.language ?? null);
    if (refused !== null) return yield* new Refused({ why: refused });
    if (video.file === null)
      return yield* new Refused({ why: 'There is no download to trim.' });
    const probe = yield* workshop.probe(video.file);
    if (!probe.hasSound)
      return yield* new Refused({
        why: 'This video has no sound, so there is nothing to trim by.',
      });
    const cached = yield* heardFor(video.id);
    const pcm = yield* workshop.sound(video.file, (fraction) =>
      step('listening', cached === null ? fraction * 0.1 : fraction),
    );
    const words = cached ?? (yield* heard(video, pcm, probe.audioStart, step));
    if (words.length === 0)
      return yield* new Refused({
        why: 'No speech was heard in this video, so there is nothing to trim.',
      });
    if (!soundsEnglish(words))
      return yield* new Refused({
        why: 'This video doesn’t sound like English. Trimming hears only English for now.',
      });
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
      levels: { ...levelsOf(pcm, SOUND_RATE, probe.audioStart) },
      choice,
      duration: probe.duration,
      fps: probe.fps,
      origin: probe.videoStart,
    });
    if (made.kept.length === 0)
      return yield* new Refused({
        why: 'The trim would keep nothing of this video.',
      });
    const short = trimmed(words, all, made.kept);
    let summary: Notes['summary'] = null;
    let why: string | null = missing;
    if (missing === null) {
      yield* step('summing', 0);
      summary = yield* summed(video, short).pipe(
        Effect.catchTag('JudgeAway', (away) =>
          Effect.sync(() => {
            missing = missingClaude(away, choice);
            why = missing;
            return null;
          }),
        ),
      );
      if (summary === null && why === null)
        why = 'Claude’s summary could not be read.';
    }
    yield* step('cutting', 0);
    const out = trimmedOf(video.id, askedAt);
    const old = before?.edit.file ?? null;
    const keep = (rendered: Rendered) =>
      Effect.gen(function* () {
        const done: Edit = {
          choice,
          state: 'ready',
          step: 'cutting',
          progress: 1,
          error: null,
          missing,
          file: out,
          size: rendered.size,
          length: rendered.probe.duration,
          cuts: made.removed.length,
          askedAt,
        };
        yield* writeJson(files, notesOf(video.id), {
          edit: done,
          lines: short.map(({ start, end, text }) => ({ start, end, text })),
          summary,
          why,
        } satisfies Notes);
        yield* edited(video.id, { edit: done });
        if (old !== null && old !== out)
          yield* Effect.ignore(files.remove(old));
      });
    yield* Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(
        restore(
          workshop.render(
            { file: video.file!, out, plan: made, probe },
            (fraction) => step('cutting', fraction),
          ),
        ),
        keep,
      ).pipe(
        Effect.onExit((exit) =>
          Exit.isSuccess(exit) || out === old
            ? Effect.void
            : Effect.ignore(files.remove(out)),
        ),
      ),
    );
  }).pipe(
    Effect.catchTags({
      Refused: ({ why }) => changed(video.id, { state: 'failed', error: why }),
      WorkFailed: ({ why }) =>
        changed(video.id, { state: 'failed', error: why }),
      SpeechFailed: ({ why }) =>
        changed(video.id, {
          state: 'failed',
          error: `Speech to text failed: ${why}`,
        }),
      FileFailed: ({ why }) =>
        changed(video.id, {
          state: 'failed',
          error: `A file could not be kept: ${why}`,
        }),
    }),
    Effect.catchDefect((defect) =>
      Effect.andThen(
        Effect.logError('A trim broke', defect),
        changed(video.id, {
          state: 'failed',
          error: 'Trimming broke on this video. Try it again.',
        }),
      ),
    ),
    Effect.asVoid,
  );

const nextOf = (videos: ReadonlyArray<Video>) =>
  [...videos]
    .filter(({ edit }) => edit?.state === 'queued')
    .sort((a, b) => a.edit!.askedAt - b.edit!.askedAt);

const changes = Effect.flatMap(Library, ({ list }) =>
  Stream.runHead(Stream.drop(SubscriptionRef.changes(list), 1)),
);

const once = Effect.gen(function* () {
  const { running } = yield* Editor;
  const waiting = nextOf(yield* listed);
  for (const video of waiting) {
    if (video.state === 'failed') {
      yield* changed(video.id, {
        state: 'failed',
        error:
          'The download failed, so there is nothing to trim. Try the download again first.',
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
    yield* Fiber.await(fiber);
    yield* Ref.set(running, null);
    yield* Plugin.status('Ready');
    return;
  }
  yield* changes;
});

export const stopped = (id: string) =>
  Effect.gen(function* () {
    const { running } = yield* Editor;
    const now = yield* Ref.get(running);
    if (now !== null && now.id === id) yield* Fiber.interrupt(now.fiber);
  });

export const trimAsked = (id: string, choice: Choice) =>
  Effect.gen(function* () {
    const video = yield* found(id);
    yield* stopped(id);
    return yield* edited(id, {
      edit: {
        choice,
        state: 'queued',
        step: video.state === 'ready' ? 'listening' : 'waiting',
        progress: 0,
        error: null,
        missing: null,
        file: null,
        size: null,
        length: null,
        cuts: null,
        askedAt: yield* Clock.currentTimeMillis,
      },
    });
  });

export const cancelled = (id: string) =>
  Effect.gen(function* () {
    const video = yield* found(id);
    if (video.edit === null || video.edit === undefined) return video;
    if (video.edit.state === 'ready') return video;
    yield* stopped(id);
    const notes = yield* notesFor(id);
    return yield* edited(id, { edit: notes?.edit ?? null });
  });

export const transcriptOf = (
  id: string,
  version: 'original' | 'trimmed' | undefined,
): Effect.Effect<Transcript, never, Library> =>
  Effect.gen(function* () {
    const video = yield* Effect.orDie(found(id));
    const ready = video.edit?.state === 'ready';
    const which = version ?? (ready ? 'trimmed' : 'original');
    const language = video.language ?? null;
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
        ? none('It is not trimmed yet: trim it to get its transcript.')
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
      ? none('It has not been heard yet: trim it to get its transcript.')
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
    const notes = video.edit?.state === 'ready' ? yield* notesFor(id) : null;
    if (notes === null || notes.summary === null)
      return {
        id,
        ready: false,
        why:
          notes?.why ??
          (video.edit?.state === 'working' || video.edit?.state === 'queued'
            ? 'It is still being trimmed; the summary comes once it is done.'
            : 'It is not trimmed yet: the summary is written when it is trimmed.'),
        overview: '',
        points: [],
        chapters: [],
      };
    return { id, ready: true, why: null, ...notes.summary };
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
