import { Actor, Command } from '@kestack/kabuki';
import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  AudioRecorder,
  Recording,
  active,
} from '../../plugins/audio-recorder/index.ts';
import {
  Transcription,
  Transcript,
} from '../../plugins/transcription/index.ts';

export const Action = Schema.Union([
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
const State = Schema.Struct({
  recordings: Schema.Array(Recording),
  selected: Schema.NullOr(Recording),
  level: Schema.Number,
  transcript: Transcript,
  progress: Schema.Number,
  failed: Schema.Boolean,
  error: Schema.String,
});
type State = typeof State.Type;
const empty: State = {
  recordings: [],
  selected: null,
  level: 0,
  transcript: { frames: 0, words: [] },
  progress: 0,
  failed: false,
  error: '',
};

const make = Effect.gen(function* () {
  const audio = yield* AudioRecorder;
  const speech = yield* Transcription;
  const changes = yield* SubscriptionRef.make(empty);
  let state = empty;
  let initialized = false;
  let processing = false;
  const refresh = Effect.gen(function* () {
    const recordings = yield* audio.list;
    const selected =
      recordings.find(active) ??
      recordings.find((r) => r.id === state.selected?.id) ??
      recordings[0] ??
      null;
    const transcript = selected
      ? yield* speech.read(selected)
      : empty.transcript;
    state = {
      ...state,
      recordings,
      selected,
      transcript: { words: transcript.words, frames: transcript.frames },
    };
    initialized = true;
  });
  const update = Effect.gen(function* () {
    if (!initialized) yield* refresh;
    const current = yield* audio.status;
    if (!current && (!state.selected || !active(state.selected))) {
      if (processing && state.progress !== speech.progress())
        state = { ...state, progress: speech.progress() };
      return;
    }
    if (current && current.recording.id !== state.selected?.id) {
      yield* refresh;
      return;
    }
    if (!current || !active(current.recording)) {
      yield* refresh;
      return;
    }
    state = {
      ...state,
      selected: current.recording,
      level: current.level,
      progress: speech.progress(),
    };
  });
  const sync = Effect.gen(function* () {
    const r = state.selected;
    if (!r || state.failed || state.transcript.frames >= r.frames) return;
    if (active(r) && r.frames - state.transcript.frames < 80000) return;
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
        case 'start':
          yield* audio.start;
          break;
        case 'pause':
          yield* audio.pause;
          break;
        case 'resume':
          yield* audio.resume;
          break;
        case 'stop':
          yield* audio.stop;
          break;
        case 'mark':
          yield* audio.addMarker(action.label, action.metadata);
          break;
        case 'open':
          state = {
            ...state,
            selected: state.recordings.find((r) => r.id === action.id) ?? null,
          };
          break;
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
      if (
        action.type === 'retry' ||
        action.type === 'start' ||
        action.type === 'open'
      )
        state = { ...state, failed: false };
      yield* refresh;
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          state = { ...state, error: String(error) };
        }),
      ),
    );
  return {
    act,
    play: audio.playback,
    watch: SubscriptionRef.changes(changes).pipe(Stream.changes),
    monitor: Stream.fromEffectRepeat(
      update.pipe(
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
        Effect.tap(() => Effect.sleep('150 millis')),
      ),
    ).pipe(Stream.changes),
    run: Effect.forever(
      sync.pipe(Effect.andThen(Effect.sleep('500 millis'))),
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
        url: yield* controller.play(id).pipe(Effect.orElseSucceed(() => '')),
      };
    }),
});
export const RecorderLive = Actor.define('Recorder', {
  requires: [Recorder],
  model: {
    state: State,
    url: Schema.NullOr(Schema.String),
    busy: Schema.Boolean,
  },
  message: {
    Changed: { state: State },
    Act: { action: Action },
    Done: {},
    Play: { id: Schema.String },
    Loaded: { id: Schema.String, url: Schema.String },
  },
}).build({
  init: () => ({ model: { state: empty, url: null, busy: false } }),
  workers: {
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
    Changed: ({ state }, { model }) => ({
      model: {
        ...model,
        state,
        url: state.selected?.id === model.state.selected?.id ? model.url : null,
      },
    }),
    Act: ({ action }, { model }) => ({
      model: { ...model, busy: true },
      command: perform(action),
    }),
    Done: (_, { model }) => ({ model: { ...model, busy: false } }),
    Play: ({ id }, { model }) => ({
      model: { ...model, busy: true },
      command: play(id),
    }),
    Loaded: ({ id, url }, { model }) => ({
      model: {
        ...model,
        busy: false,
        url: model.state.selected?.id === id ? url : null,
      },
    }),
  },
});
