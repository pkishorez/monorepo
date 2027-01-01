import { Actor, Command } from '@kestack/kabuki';
import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
  Semaphore,
} from 'effect';
import {
  AudioRecorder,
  Point,
  strokeMetadata,
  rate,
  Recording,
  active,
} from '../../plugins/audio-recorder/index.ts';
import {
  EMPTY,
  Transcription,
  Transcript,
} from '../../plugins/transcription/index.ts';

export const Action = Schema.Union([
  Schema.Struct({
    type: Schema.Literal('begin'),
    key: Schema.String,
    label: Schema.String,
  }),
  Schema.Struct({
    type: Schema.Literal('end'),
    key: Schema.String,
    points: Schema.Array(Point),
    elapsed: Schema.Number,
  }),
  Schema.Struct({
    type: Schema.Literals(['start', 'pause', 'resume', 'stop', 'retry']),
  }),
  Schema.Struct({
    type: Schema.Literals(['open', 'remove']),
    id: Schema.String,
  }),
  Schema.Struct({
    type: Schema.Literal('mark'),
    label: Schema.String,
    metadata: Schema.Json,
  }),
]);
const LIVE = '80 millis';
const STILL = '500 millis';
const ENOUGH = rate * 0.2;
const Wave = Schema.Struct({
  from: Schema.Number,
  peaks: Schema.Array(Schema.Number),
});
export type Wave = typeof Wave.Type;
const State = Schema.Struct({
  recordings: Schema.Array(Recording),
  selected: Schema.NullOr(Recording),
  wave: Wave,
  transcript: Transcript,
  progress: Schema.Number,
  engine: Schema.String,
  failed: Schema.Boolean,
  error: Schema.String,
});
type State = typeof State.Type;
const empty: State = {
  recordings: [],
  selected: null,
  wave: { from: 0, peaks: [] },
  transcript: EMPTY,
  progress: 0,
  engine: '',
  failed: false,
  error: '',
};

const make = Effect.gen(function* () {
  const audio = yield* AudioRecorder;
  const speech = yield* Transcription;
  const changes = yield* SubscriptionRef.make(empty);
  const serial = yield* Semaphore.make(1);
  let pen:
    | {
        key: string;
        handle: Effect.Success<ReturnType<typeof audio.beginMarker>>;
      }
    | undefined;
  let state = empty;
  let initialized = false;
  let processing = false;
  const refresh = (id = state.selected?.id) =>
    Effect.gen(function* () {
      const recordings = yield* audio.list;
      const selected =
        recordings.find(active) ??
        recordings.find((r) => r.id === id) ??
        recordings[0] ??
        null;
      const transcript = selected
        ? yield* speech.read(selected)
        : empty.transcript;
      state = {
        ...state,
        recordings,
        selected,
        transcript:
          selected &&
          selected.id === state.selected?.id &&
          state.transcript.frames >= transcript.frames
            ? state.transcript
            : {
                frames: transcript.frames,
                words: transcript.words,
                draft: [],
                heard: transcript.frames,
              },
      };
      initialized = true;
    });
  const update = Effect.gen(function* () {
    if (!initialized) yield* refresh();
    const current = yield* audio.status;
    if (!current && (!state.selected || !active(state.selected))) {
      if (processing && state.progress !== speech.progress())
        state = { ...state, progress: speech.progress() };
      return;
    }
    if (current && current.recording.id !== state.selected?.id) {
      yield* refresh();
      return;
    }
    if (!current || !active(current.recording)) {
      yield* refresh();
      return;
    }
    state = {
      ...state,
      selected: current.recording,
      wave: current.wave,
      progress: speech.progress(),
      engine: speech.engine(),
    };
  });
  const sync = Effect.gen(function* () {
    const r = state.selected;
    if (!r || state.failed || state.transcript.frames >= r.frames) return;
    if (r.state === 'recording' && r.frames - state.transcript.heard < ENOUGH)
      return;
    processing = true;
    const transcript = yield* speech.advance(r).pipe(
      Effect.catch(() =>
        Effect.sync(() => {
          if (state.selected?.id === r.id) state = { ...state, failed: true };
          return null;
        }),
      ),
    );
    if (!transcript) return;
    if (state.selected?.id === r.id)
      state = { ...state, transcript, progress: speech.progress() };
  }).pipe(
    Effect.ensuring(
      Effect.sync(() => {
        processing = false;
      }),
    ),
  );
  const act = (action: typeof Action.Type) =>
    Effect.gen(function* () {
      state = { ...state, error: '' };
      switch (action.type) {
        case 'begin': {
          pen = {
            key: action.key,
            handle: yield* audio.beginMarker(action.label, {}),
          };
          return;
        }
        case 'end': {
          if (pen?.key !== action.key) return;
          const { handle } = pen;
          pen = undefined;
          const first = action.points[0];
          if (!first) return;
          if (action.points.length === 1) {
            yield* handle.update({
              kind: 'image.tap',
              image: 'landscape',
              x: first.x,
              y: first.y,
            });
            yield* handle.point;
          } else {
            yield* handle.update(strokeMetadata(action.points, action.elapsed));
            yield* handle.end;
          }
          yield* update;
          return;
        }
        case 'start':
          const started = yield* audio.start;
          yield* speech.warm;
          state = {
            ...empty,
            selected: started,
            recordings: [
              started,
              ...state.recordings.filter((r) => r.id !== started.id),
            ],
          };
          initialized = true;
          return;
        case 'pause':
          pen = undefined;
          const paused = yield* audio.pause;
          state = { ...state, selected: paused.recording };
          return;
        case 'resume':
          const resumed = yield* audio.resume;
          state = { ...state, selected: resumed.recording };
          return;
        case 'stop':
          pen = undefined;
          yield* audio.stop;
          break;
        case 'mark':
          yield* audio.addMarker(action.label, action.metadata);
          yield* update;
          return;
        case 'open':
          yield* refresh(action.id);
          state = { ...state, failed: false };
          return;
        case 'remove':
          if (processing) {
            state = {
              ...state,
              error: 'Wait for this section to finish transcribing.',
            };
            return;
          }
          yield* audio.remove(action.id);
          break;
        case 'retry':
          break;
      }
      if (action.type === 'retry') state = { ...state, failed: false };
      yield* refresh();
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          state = { ...state, error: String(error) };
        }),
      ),
      Effect.tap(() => SubscriptionRef.set(changes, state)),
      serial.withPermits(1),
    );
  const idle = Effect.raceFirst(
    Effect.sleep(STILL),
    SubscriptionRef.changes(changes).pipe(
      Stream.filter(({ selected }) => !!selected && active(selected)),
      Stream.take(1),
      Stream.runDrain,
    ),
  );
  return {
    act,
    warm: Effect.suspend(() =>
      state.recordings.length ? speech.warm : Effect.void,
    ),
    play: audio.playback,
    watch: SubscriptionRef.changes(changes).pipe(Stream.changes),
    monitor: Stream.fromEffectRepeat(
      update.pipe(
        serial.withPermits(1),
        Effect.catch((error) =>
          Effect.sync(() => {
            state = { ...state, error: String(error) };
          }),
        ),
        Effect.tap(() =>
          SubscriptionRef.get(changes).pipe(
            Effect.flatMap((prev) =>
              prev === state
                ? Effect.void
                : SubscriptionRef.set(changes, state),
            ),
          ),
        ),
        Effect.map(() => state),
        Effect.tap(({ selected }) =>
          selected && active(selected) ? Effect.sleep(LIVE) : idle,
        ),
      ),
    ).pipe(Stream.changes),
    run: Effect.forever(
      sync.pipe(Effect.andThen(Effect.sleep('150 millis'))),
    ).pipe(Effect.ensuring(Effect.sync(speech.close))),
  };
});
export class Recorder extends Context.Service<
  Recorder,
  Effect.Success<typeof make>
>()('Hybrid/Recorder') {
  static readonly layer = Layer.effect(Recorder, make).pipe(
    Layer.provide(Layer.merge(AudioRecorder.layer, Transcription.layer)),
  );
}
const perform = Command.make('recording', {
  args: Action,
  run: (action) =>
    Effect.gen(function* () {
      const controller = yield* Recorder;
      yield* controller.act(action);
      return { _tag: 'Done' as const };
    }),
});
const play = Command.make('playback', {
  args: Schema.String,
  run: (id) =>
    Effect.gen(function* () {
      const controller = yield* Recorder;
      return {
        _tag: 'Loaded' as const,
        id,
        ...(yield* controller.play(id).pipe(
          Effect.orElseSucceed(() => ({
            url: '',
            peaks: [],
          })),
        )),
      };
    }),
});
export const RecorderLive = Actor.define('Recorder', {
  requires: [Recorder],
  model: {
    state: State,
    url: Schema.NullOr(Schema.String),
    peaks: Schema.Array(Schema.Number),
    busy: Schema.Boolean,
  },
  message: {
    Changed: { state: State },
    Act: { action: Action },
    Done: {},
    Play: { id: Schema.String },
    Loaded: {
      id: Schema.String,
      url: Schema.String,
      peaks: Schema.Array(Schema.Number),
    },
  },
}).build({
  init: () => ({
    model: { state: empty, url: null, peaks: [], busy: false },
  }),
  workers: {
    warm: { run: () => Effect.flatMap(Recorder, (r) => r.warm) },
    observe: {
      run: (self) =>
        Effect.flatMap(Recorder, (r) =>
          Stream.runForEach(r.watch, (state) =>
            self.send({ _tag: 'Changed', state }),
          ),
        ),
    },
  },
  on: {
    Changed: ({ state }, { model }) => {
      const before = model.state.selected;
      const now = state.selected;
      const same = before?.id === now?.id;
      const saved = !!now && !active(now);
      const next = {
        ...model,
        state,
        url: same ? model.url : null,
        peaks: same ? model.peaks : [],
      };
      return saved && !(same && before && !active(before))
        ? { model: next, command: play(now.id) }
        : { model: next };
    },
    Act: ({ action }, { model }) => ({
      model: { ...model, busy: true },
      command: perform(action),
    }),
    Done: (_, { model }) => ({ model: { ...model, busy: false } }),
    Play: ({ id }) => ({ command: play(id) }),
    Loaded: ({ id, url, peaks }, { model }) =>
      model.state.selected?.id === id
        ? { model: { ...model, url, peaks } }
        : {},
  },
});
