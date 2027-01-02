import { Context } from 'effect';
import type { Effect, Scope, Stream } from 'effect';
import type { NoteNow, VoiceError } from '@kestack/plugin-voice';
import type { Talk } from '../../../shared/index.ts';

export class Microphone extends Context.Service<
  Microphone,
  {
    readonly take: (talk: Talk) => Effect.Effect<Taken, never, Scope.Scope>;
    readonly write: (noteId: string) => Stream.Stream<NoteNow>;
    readonly forget: (noteId: string) => Effect.Effect<void>;
  }
>()('ConnectUi/capability/Microphone') {}

export interface Taken {
  readonly record: Effect.Effect<Recording, VoiceError, Scope.Scope>;
  readonly lost: Effect.Effect<'Taken' | 'Dropped'>;
}

export interface Recording {
  readonly noteId: string;
  readonly changes: Stream.Stream<NoteNow, VoiceError>;
  readonly stop: Effect.Effect<void, VoiceError>;
  readonly keep: Effect.Effect<void>;
}
