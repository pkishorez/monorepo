import { Actor, Command } from '@kestack/kabuki';
import {
  NoteNow,
  SavedNote,
  Voice,
  type Mark,
  type Note,
  type OpenMark,
  type VoiceError,
} from '@kestack/plugin-voice';
import {
  Context,
  Effect,
  Layer,
  Schema,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';

export const Point = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
  elapsed: Schema.Number,
});
export type Point = typeof Point.Type;

export const Action = Schema.Union([
  Schema.Struct({
    type: Schema.Literals(['start', 'pause', 'resume', 'stop', 'bookmark']),
  }),
  Schema.Struct({ type: Schema.Literal('begin'), key: Schema.String }),
  Schema.Struct({
    type: Schema.Literal('end'),
    key: Schema.String,
    label: Schema.String,
    points: Schema.Array(Point),
    elapsed: Schema.Number,
  }),
  Schema.Struct({ type: Schema.Literal('remove'), id: Schema.String }),
]);

export const isActive = ({ state }: Pick<NoteNow, 'state'>) =>
  state === 'Recording' || state === 'Paused';

export const strokeMetadata = (
  points: ReadonlyArray<Point>,
  elapsed: number,
) => ({
  kind: 'stroke',
  image: 'landscape',
  points: points.map(({ x, y, elapsed: ms }) => ({
    x,
    y,
    fraction: Math.min(1, Math.max(0, ms / Math.max(1, elapsed))),
  })),
});

const drawn = (
  mark: OpenMark,
  { label, points, elapsed }: Extract<typeof Action.Type, { type: 'end' }>,
): Effect.Effect<Mark | void, VoiceError> => {
  const [first, ...more] = points;
  if (!first) return Effect.void;
  const { x, y } = first;
  return more.length === 0
    ? mark.point(label, { kind: 'image.tap', image: 'landscape', x, y })
    : mark.end(label, strokeMetadata(points, elapsed));
};

const make = Effect.gen(function* () {
  const voice = yield* Voice;
  const scope = yield* Effect.scope;
  const note = yield* SubscriptionRef.make<Note | null>(yield* voice.current);
  let pen: { readonly key: string; readonly mark: OpenMark } | undefined;
  const withNote = <A>(run: (note: Note) => Effect.Effect<A, VoiceError>) =>
    Effect.flatMap(
      SubscriptionRef.get(note),
      (now): Effect.Effect<A | void, VoiceError> =>
        now === null ? Effect.void : run(now),
    );
  const act = (
    action: typeof Action.Type,
  ): Effect.Effect<unknown, VoiceError> => {
    switch (action.type) {
      case 'start':
        return voice.record({ owner: 'this-device' }).pipe(
          Scope.provide(scope),
          Effect.flatMap((made) => SubscriptionRef.set(note, made)),
          Effect.andThen(voice.warm),
        );
      case 'pause':
        return withNote(({ pause }) => pause);
      case 'resume':
        return withNote(({ resume }) => resume);
      case 'stop':
        return withNote(({ stop }) => stop);
      case 'bookmark':
        return withNote(({ beginMark }) =>
          Effect.flatMap(beginMark, ({ point }) =>
            point('Bookmark', { kind: 'bookmark' }),
          ),
        );
      case 'begin':
        return withNote(({ beginMark }) =>
          Effect.map(beginMark, (mark) => {
            pen = { key: action.key, mark };
          }),
        );
      case 'end': {
        const begun = pen;
        if (begun?.key !== action.key) return Effect.void;
        pen = undefined;
        return drawn(begun.mark, action);
      }
      case 'remove':
        return voice.notes.remove(action.id);
    }
  };
  return {
    act,
    warm: voice.warm,
    notes: voice.notes,
    isRecording: SubscriptionRef.changes(note).pipe(
      Stream.switchMap((now) =>
        now === null
          ? Stream.succeed(false)
          : Stream.concat(
              Stream.map(now.changes, isActive),
              Stream.succeed(false),
            ),
      ),
      Stream.changes,
    ),
  };
});

export class Recorder extends Context.Service<
  Recorder,
  Effect.Success<typeof make>
>()('Hybrid/Recorder') {
  static readonly layer = Layer.effect(Recorder, make).pipe(
    Layer.provide(Voice.layer),
  );
}

const Listed = Schema.Array(SavedNote);

const listed = Effect.gen(function* () {
  const { notes } = yield* Recorder;
  return {
    _tag: 'Listed' as const,
    recordings: yield* Effect.orElseSucceed(notes.list, () => []),
  };
});
const list = Command.make('list', { args: Schema.Null, run: () => listed });
const perform = Command.make('recording', {
  args: Action,
  run: (action) =>
    Effect.gen(function* () {
      const { act } = yield* Recorder;
      const error = yield* act(action).pipe(
        Effect.as(''),
        Effect.catch(({ why }) => Effect.succeed(why)),
      );
      return { ...(yield* listed), _tag: 'Done' as const, error };
    }),
});
const play = Command.make('playback', {
  args: Schema.String,
  run: (id) =>
    Effect.gen(function* () {
      const { notes } = yield* Recorder;
      const sound = yield* notes
        .playback(id)
        .pipe(Effect.orElseSucceed(() => ({ url: '', peaks: [] })));
      return { _tag: 'Loaded' as const, id, ...sound };
    }),
});

interface Shown {
  readonly recordings: ReadonlyArray<SavedNote>;
  readonly selected: string | null;
}

const showing = <M extends Shown>(
  model: M,
  recordings: ReadonlyArray<SavedNote>,
  wanted = model.selected,
) => {
  const found =
    recordings.find(isActive) ??
    recordings.find(({ id }) => id === wanted) ??
    recordings[0];
  const selected = found?.id ?? null;
  return selected === model.selected
    ? { ...model, recordings }
    : {
        ...model,
        recordings,
        selected,
        now: null,
        isWritten: false,
        url: null,
        peaks: [],
      };
};

export const RecorderLive = Actor.define('Recorder', {
  requires: [Recorder],
  model: {
    recordings: Listed,
    selected: Schema.NullOr(Schema.String),
    now: Schema.NullOr(NoteNow),
    isWritten: Schema.Boolean,
    tries: Schema.Number,
    url: Schema.NullOr(Schema.String),
    peaks: Schema.Array(Schema.Number),
    busy: Schema.Boolean,
    error: Schema.String,
  },
  message: {
    Listed: { recordings: Listed },
    Changed: { id: Schema.String, now: NoteNow },
    Written: { id: Schema.String },
    Act: { action: Action },
    Done: { recordings: Listed, error: Schema.String },
    Opened: { id: Schema.String },
    Retried: {},
    Play: { id: Schema.String },
    Loaded: {
      id: Schema.String,
      url: Schema.String,
      peaks: Schema.Array(Schema.Number),
    },
  },
}).build({
  init: () => ({
    model: {
      recordings: [],
      selected: null,
      now: null,
      isWritten: false,
      tries: 0,
      url: null,
      peaks: [],
      busy: false,
      error: '',
    },
  }),
  workers: {
    saved: { run: (self) => Effect.flatMap(listed, self.send) },
    warm: {
      each: ({ model }) => (model.recordings.length > 0 ? ['on'] : []),
      run: () => Effect.flatMap(Recorder, ({ warm }) => warm),
    },
    words: {
      each: ({ model }) =>
        model.selected === null ? [] : [`${model.tries} ${model.selected}`],
      run: (self, key) =>
        Effect.gen(function* () {
          const id = key.slice(key.indexOf(' ') + 1);
          const { notes } = yield* Recorder;
          yield* Stream.runForEach(notes.write(id), (now) =>
            self.send({ _tag: 'Changed', id, now }),
          );
          yield* self.send({ _tag: 'Written', id });
        }),
    },
  },
  on: {
    Listed: ({ recordings }, { model }) => ({
      model: showing(model, recordings),
    }),
    Changed: ({ id, now }, { model }) => {
      if (id !== model.selected) return {};
      const hasEnded = !isActive(now) && (!model.now || isActive(model.now));
      const next = { model: { ...model, now } };
      return hasEnded && model.url === null
        ? { ...next, command: [play(id), list(null)] }
        : next;
    },
    Written: ({ id }, { model }) =>
      id === model.selected ? { model: { ...model, isWritten: true } } : {},
    Act: ({ action }, { model }) => ({
      model: { ...model, busy: true, error: '' },
      command: perform(action),
    }),
    Done: ({ recordings, error }, { model }) => ({
      model: { ...showing(model, recordings), busy: false, error },
    }),
    Opened: ({ id }, { model }) => ({
      model: showing(model, model.recordings, id),
    }),
    Retried: (_, { model }) => ({
      model: { ...model, tries: model.tries + 1, isWritten: false },
    }),
    Play: ({ id }) => ({ command: play(id) }),
    Loaded: ({ id, url, peaks }, { model }) =>
      model.selected === id ? { model: { ...model, url, peaks } } : {},
  },
});
