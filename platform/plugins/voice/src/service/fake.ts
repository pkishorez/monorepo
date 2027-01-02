import { Fake } from '@kestack/kabuki/fake';
import { Clock, Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Voice } from './service.ts';
import { PEAK_MS } from './shared/index.ts';
import {
  type Mark,
  type Note,
  type NoteNow,
  SavedNote,
  VoiceError,
  type VoiceService,
  Word,
} from './voice.ts';

const PACE_MS = 90;
const LATE_MS = 500;
const DRAFTS = 2;
const PEAKS_KEPT = 2000 / PEAK_MS;
const SAMPLE = 'Remind me to water the plants on Friday';
const BROKEN = 'The words could not be written down.';
const STUCK = 'The recorder did not answer.';
const NOT_STARTED = 'The microphone did not start.';
const SILENT_SOUND =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';

const KeptNote = Schema.Struct({
  ...SavedNote.fields,
  unsaid: Schema.Array(Schema.String),
  said: Schema.Array(Word),
  written: Schema.Number,
  problem: Schema.NullOr(Schema.String),
  isLate: Schema.Boolean,
});
type KeptNote = typeof KeptNote.Type;

const State = Schema.Struct({
  next: Schema.NullOr(Schema.String),
  isRefused: Schema.Boolean,
  isUnplugged: Schema.Boolean,
  breaks: Schema.Boolean,
  isLate: Schema.Boolean,
  isStuck: Schema.Boolean,
  isHeld: Schema.Boolean,
  isStartStuck: Schema.Boolean,
  areWordsHeld: Schema.Boolean,
  notes: Schema.Array(KeptNote),
});
type State = typeof State.Type;

const isActive = ({ state }: KeptNote) =>
  state === 'Recording' || state === 'Paused';

const isOver = (note: KeptNote) =>
  !isActive(note) &&
  (note.problem !== null || note.written === note.said.length);

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean);

const waveOf = ({ ms, said }: KeptNote): NoteNow['wave'] => {
  const count = Math.floor(ms / PEAK_MS);
  const from = Math.max(0, count - PEAKS_KEPT);
  const isSpoken = (at: number) =>
    said.some(({ atMs, endMs }) => atMs <= at && at < endMs);
  return {
    from,
    peaks: Array.from({ length: count - from }, (_, index) => {
      const peak = from + index;
      return isSpoken(peak * PEAK_MS)
        ? 0.15 + 0.35 * Math.abs(Math.sin(peak * 1.7))
        : 0.004;
    }),
  };
};

const nowOf = (note: KeptNote): NoteNow => ({
  state: note.state,
  ms: note.ms,
  wave: waveOf(note),
  words: note.said.slice(0, note.written),
  draft:
    note.problem === null && !note.isLate ? note.said.slice(note.written) : [],
  preparing: null,
  problem: note.problem,
});

const settled = (note: KeptNote, breaks: boolean): KeptNote =>
  breaks || note.problem !== null
    ? { ...note, problem: note.problem ?? BROKEN }
    : { ...note, written: note.said.length };

const saidAll = (note: KeptNote): KeptNote =>
  note.unsaid.reduce<KeptNote>((now) => heardMore(now, false), note);

const heardMore = (note: KeptNote, breaks: boolean): KeptNote => {
  const [text, ...unsaid] = note.unsaid;
  const ms = note.ms + PACE_MS;
  const grown = { ...note, ms, unsaid };
  if (text === undefined) return note.isLate ? grown : settled(grown, breaks);
  const said = [...note.said, { text, atMs: note.ms, endMs: ms }];
  return breaks || note.problem !== null
    ? { ...grown, said, problem: note.problem ?? BROKEN }
    : {
        ...grown,
        said,
        written: note.isLate ? 0 : Math.max(note.written, said.length - DRAFTS),
      };
};

const withNote = (
  now: State,
  id: string,
  change: (note: KeptNote) => KeptNote,
): State => ({
  ...now,
  notes: now.notes.map((note) => (note.id === id ? change(note) : note)),
});

const cutShort = (now: State, state: 'Paused' | 'Interrupted'): State => ({
  ...now,
  notes: now.notes.map((note) =>
    isActive(note) ? { ...settled(note, now.breaks), state } : note,
  ),
});

const control = (description: string, change: (now: State) => State) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, change),
  );

const failed = (why: string) => new VoiceError({ reason: 'Failed', why });

const voiceOn = (
  state: SubscriptionRef.SubscriptionRef<State>,
): VoiceService => {
  const change = (id: string, to: (note: KeptNote, now: State) => KeptNote) =>
    SubscriptionRef.update(state, (now) =>
      withNote(now, id, (note) => to(note, now)),
    );
  const find = (id: string) =>
    Effect.map(SubscriptionRef.get(state), ({ notes }) =>
      notes.find((note) => note.id === id),
    );
  const ended = (id: string) =>
    Effect.flatMap(find(id), (note) => {
      if (note === undefined)
        return Effect.fail(failed('There is no such recording.'));
      return isActive(note)
        ? Effect.fail(
            new VoiceError({
              reason: 'Busy',
              why: 'Stop the recording first.',
            }),
          )
        : Effect.succeed(note);
    });
  const active = (id: string) =>
    Effect.flatMap(find(id), (note) =>
      note !== undefined && isActive(note)
        ? Effect.succeed(note)
        : Effect.fail(failed('This recording has ended.')),
    );
  const talking = (id: string) =>
    Effect.flatMap(active(id), (note) =>
      note.state === 'Recording'
        ? Effect.succeed(note)
        : Effect.fail(failed('The recording is paused.')),
    );
  const watch = (id: string) =>
    SubscriptionRef.changes(state).pipe(
      Stream.map(({ notes }) => notes.find((note) => note.id === id)),
      Stream.takeWhile((note) => note !== undefined),
      Stream.changes,
      Stream.takeUntil(isOver),
      Stream.map(nowOf),
    );
  const listen = (id: string) =>
    Effect.forever(
      Effect.andThen(
        Effect.sleep(PACE_MS),
        change(id, (note, { breaks }) =>
          note.state === 'Recording' ? heardMore(note, breaks) : note,
        ),
      ),
    );
  const noteOf = (id: string): Note => ({
    id,
    changes: watch(id),
    pause: Effect.andThen(
      active(id),
      change(id, (note, { breaks }) => ({
        ...settled(note, breaks),
        state: 'Paused',
      })),
    ),
    resume: Effect.andThen(
      active(id),
      change(id, (note) => ({ ...note, state: 'Recording' })),
    ),
    stop: Effect.gen(function* () {
      const note = yield* find(id);
      if (note === undefined || !isActive(note)) return;
      const isStuck = yield* SubscriptionRef.modify(state, (now) => [
        now.isStuck,
        { ...now, isStuck: false },
      ]);
      if (isStuck) return yield* failed(STUCK);
      if (note.isLate) {
        yield* change(id, (now) => ({ ...saidAll(now), state: 'Stopped' }));
        yield* Effect.sleep(LATE_MS);
        yield* Fake.until(state, ({ areWordsHeld }) => !areWordsHeld);
      }
      yield* change(id, (now, { breaks }) => ({
        ...settled(now, breaks),
        state: 'Stopped',
      }));
    }),
    beginMark: Effect.map(talking(id), ({ ms: atMs }) => {
      const mark = (one: Omit<Mark, 'id' | 'atMs'>) =>
        Effect.gen(function* () {
          const { marks } = yield* talking(id);
          const made: Mark = {
            id: `${id}-mark-${marks.length + 1}`,
            atMs,
            ...one,
          };
          yield* change(id, (note) => ({
            ...note,
            marks: [...note.marks, made].toSorted((a, b) => a.atMs - b.atMs),
          }));
          return made;
        });
      return {
        point: (label, metadata) => mark({ label, metadata }),
        end: (label, metadata) =>
          Effect.flatMap(talking(id), ({ ms }) =>
            mark({ label, metadata, endMs: ms }),
          ),
      };
    }),
  });
  const open = Effect.gen(function* () {
    const isStuck = yield* SubscriptionRef.modify(state, (now) => [
      now.isStartStuck,
      { ...now, isStartStuck: false },
    ]);
    if (isStuck) {
      yield* Effect.sleep(LATE_MS);
      return yield* failed(NOT_STARTED);
    }
    yield* Fake.until(state, ({ isHeld }) => !isHeld);
  });
  const begin = ({
    owner,
    id: asked,
  }: Parameters<VoiceService['record']>[0]): Effect.Effect<Note, VoiceError> =>
    Effect.gen(function* () {
      const created = yield* Clock.currentTimeMillis;
      const id = yield* Effect.flatten(
        SubscriptionRef.modify(
          state,
          (now): readonly [Effect.Effect<string, VoiceError>, State] => {
            if (now.isUnplugged)
              return [Effect.fail(failed('There is no microphone.')), now];
            if (now.isRefused)
              return [
                Effect.fail(
                  new VoiceError({
                    reason: 'Refused',
                    why: 'The microphone is not allowed.',
                  }),
                ),
                now,
              ];
            if (now.notes.some(isActive))
              return [
                Effect.fail(
                  new VoiceError({
                    reason: 'Busy',
                    why: 'Something else is being recorded.',
                  }),
                ),
                now,
              ];
            const id = asked ?? `note-${created}-${now.notes.length + 1}`;
            const note: KeptNote = {
              id,
              owner,
              created,
              ms: 0,
              state: 'Recording',
              marks: [],
              unsaid: wordsIn(now.next ?? SAMPLE),
              said: [],
              written: 0,
              problem: null,
              isLate: now.isLate,
            };
            return [
              Effect.succeed(id),
              { ...now, next: null, notes: [note, ...now.notes] },
            ];
          },
        ),
      );
      return noteOf(id);
    });
  return {
    support: SubscriptionRef.changes(state).pipe(
      Stream.map(({ isUnplugged }) => isUnplugged),
      Stream.changes,
      Stream.map((isUnplugged) =>
        isUnplugged
          ? { _tag: 'Unavailable', reason: 'NoMicrophone' }
          : { _tag: 'Available' },
      ),
    ),
    warm: Effect.void,
    record: (to) =>
      Effect.gen(function* () {
        yield* open;
        const note = yield* Effect.acquireRelease(begin(to), ({ stop }) =>
          Effect.ignore(stop),
        );
        yield* Effect.forkScoped(listen(note.id));
        return note;
      }),
    current: Effect.map(SubscriptionRef.get(state), ({ notes }) => {
      const note = notes.find(isActive);
      return note === undefined ? null : noteOf(note.id);
    }),
    notes: {
      list: Effect.map(SubscriptionRef.get(state), ({ notes }) =>
        notes.map(({ id, owner, created, ms, state, marks }) => ({
          id,
          owner,
          created,
          ms,
          state,
          marks,
        })),
      ),
      playback: (id) =>
        Effect.map(ended(id), (note) => ({
          url: SILENT_SOUND,
          peaks: waveOf(note).peaks,
        })),
      write: (id) =>
        Stream.unwrap(
          Effect.gen(function* () {
            yield* change(id, (note) =>
              isActive(note) || note.problem === null
                ? note
                : { ...note, problem: null, written: 0 },
            );
            yield* Effect.forkScoped(
              Effect.forever(
                Effect.andThen(
                  Effect.sleep(PACE_MS),
                  change(id, (note, { breaks }) => {
                    if (isActive(note) || isOver(note)) return note;
                    return breaks
                      ? { ...note, problem: BROKEN }
                      : { ...note, written: note.written + 1 };
                  }),
                ),
              ),
            );
            return watch(id);
          }),
        ),
      remove: (id) =>
        Effect.andThen(
          ended(id),
          SubscriptionRef.update(state, (now) => ({
            ...now,
            notes: now.notes.filter((one) => one.id !== id),
          })),
        ),
      keepOnly: (owners) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          notes: now.notes.filter(({ owner }) => owners.includes(owner)),
        })),
    },
  };
};

export const voice = Fake.make({
  name: 'voice',
  state: State,
  initial: {
    next: null,
    isRefused: false,
    isUnplugged: false,
    breaks: false,
    isLate: false,
    isStuck: false,
    isHeld: false,
    isStartStuck: false,
    areWordsHeld: false,
    notes: [],
  },
  controls: {
    SayNext: Fake.control(
      State,
      Schema.Struct({ text: Schema.String }).annotate({
        title: 'Decides what the person says next',
        description:
          'Sets what the person says in the next recording, word by word from its start.',
      }),
      ({ text }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, next: text })),
    ),
    RefuseMicrophone: control(
      'Makes the person say no to the microphone.',
      (now) => ({ ...now, isRefused: true }),
    ),
    AllowMicrophone: control(
      'Makes the person say yes to the microphone.',
      (now) => ({ ...now, isRefused: false }),
    ),
    TakeMicrophoneAway: control(
      'Pauses the recording under way, as a phone call does. What was said is kept.',
      (now) => cutShort(now, 'Paused'),
    ),
    BreakWriting: control(
      'Keeps words from being written down. Recording goes on.',
      (now) => ({ ...now, breaks: true }),
    ),
    MendWriting: control('Lets words be written down again.', (now) => ({
      ...now,
      breaks: false,
    })),
    WriteLate: control(
      'Shows no words until a moment after the recording ends, as a slow device does.',
      (now) => ({ ...now, isLate: true }),
    ),
    HoldWords: control(
      'Shows no words after a recording ends, until it lets them.',
      (now) => ({ ...now, isLate: true, areWordsHeld: true }),
    ),
    LetWordsCome: control('Shows the words held.', (now) => ({
      ...now,
      areWordsHeld: false,
    })),
    StopStuck: control(
      'Fails the next stop of a recording once, as a recorder that does not answer does.',
      (now) => ({ ...now, isStuck: true }),
    ),
    HoldMicrophone: control(
      'Keeps a microphone that was asked for from starting, until it lets it.',
      (now) => ({ ...now, isHeld: true }),
    ),
    LetMicrophoneStart: control('Starts the microphone held.', (now) => ({
      ...now,
      isHeld: false,
    })),
    StartStuck: control(
      'Fails the next recording once, after a moment, as a microphone that never starts does.',
      (now) => ({ ...now, isStartStuck: true }),
    ),
    UnplugMicrophone: control(
      'Takes the microphone off this device, which ends a recording under way.',
      (now) => ({
        ...cutShort(now, 'Interrupted'),
        isUnplugged: true,
      }),
    ),
    PlugInMicrophone: control('Puts a microphone on this device.', (now) => ({
      ...now,
      isUnplugged: false,
    })),
  },
  layer: (state) => Layer.succeed(Voice)(voiceOn(state)),
});
