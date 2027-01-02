import { Schema, type Effect, type Scope, type Stream } from 'effect';

export const Wave = Schema.Struct({
  from: Schema.Number,
  peaks: Schema.Array(Schema.Number),
});
export type Wave = typeof Wave.Type;

export const Word = Schema.Struct({
  text: Schema.String,
  atMs: Schema.Number,
  endMs: Schema.Number,
});
export type Word = typeof Word.Type;

export const VoiceSupport = Schema.TaggedUnion({
  Available: {},
  Unavailable: { reason: Schema.Literals(['NoMicrophone', 'AppLacksPlugin']) },
});
export type VoiceSupport = typeof VoiceSupport.Type;

export const NoteState = Schema.Literals([
  'Recording',
  'Paused',
  'Interrupted',
  'Stopped',
]);
export type NoteState = typeof NoteState.Type;

export const NoteNow = Schema.Struct({
  state: NoteState,
  ms: Schema.Number,
  wave: Wave,
  words: Schema.Array(Word),
  draft: Schema.Array(Word),
  preparing: Schema.NullOr(Schema.Number),
  problem: Schema.NullOr(Schema.String),
});
export type NoteNow = typeof NoteNow.Type;

export const Mark = Schema.Struct({
  id: Schema.String,
  atMs: Schema.Number,
  endMs: Schema.optionalKey(Schema.Number),
  label: Schema.String,
  metadata: Schema.Json,
});
export type Mark = typeof Mark.Type;

export const SavedNote = Schema.Struct({
  id: Schema.String,
  owner: Schema.String,
  created: Schema.Number,
  ms: Schema.Number,
  state: NoteState,
  marks: Schema.Array(Mark),
});
export type SavedNote = typeof SavedNote.Type;

export class VoiceError extends Schema.TaggedError<VoiceError>()('VoiceError', {
  reason: Schema.Literals(['Refused', 'Busy', 'Failed']),
  why: Schema.String,
}) {}

export interface Playback {
  readonly url: string;
  readonly peaks: ReadonlyArray<number>;
}

export interface OpenMark {
  readonly point: (
    label: string,
    metadata: Schema.Json,
  ) => Effect.Effect<Mark, VoiceError>;
  readonly end: (
    label: string,
    metadata: Schema.Json,
  ) => Effect.Effect<Mark, VoiceError>;
}

export interface Note {
  readonly id: string;
  readonly changes: Stream.Stream<NoteNow>;
  readonly pause: Effect.Effect<void, VoiceError>;
  readonly resume: Effect.Effect<void, VoiceError>;
  readonly stop: Effect.Effect<void, VoiceError>;
  readonly beginMark: Effect.Effect<OpenMark, VoiceError>;
}

export interface Notes {
  readonly list: Effect.Effect<ReadonlyArray<SavedNote>, VoiceError>;
  readonly playback: (id: string) => Effect.Effect<Playback, VoiceError>;
  readonly write: (id: string) => Stream.Stream<NoteNow>;
  readonly remove: (id: string) => Effect.Effect<void, VoiceError>;
  readonly keepOnly: (
    owners: ReadonlyArray<string>,
  ) => Effect.Effect<void, VoiceError>;
}

export interface VoiceService {
  readonly support: Stream.Stream<VoiceSupport>;
  readonly warm: Effect.Effect<void>;
  readonly record: (to: {
    readonly owner: string;
    readonly id?: string;
  }) => Effect.Effect<Note, VoiceError, Scope.Scope>;
  readonly current: Effect.Effect<Note | null>;
  readonly notes: Notes;
}
