import { Effect, Layer, Ref, Schedule, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Voice } from '@kestack/plugin-voice';
import type { ConnectUiShape } from '../../../shape.ts';
import { lostTo } from '../../../shared/index.ts';
import type { Talk } from '../../../shared/index.ts';
import { Microphone } from '../contract/index.ts';

const UNTIL_THE_LAST_ONE_STOPPED = {
  schedule: Schedule.spaced('50 millis'),
  times: 40,
};

export const microphoneLayer = (self: SelfOf<typeof ConnectUiShape, 'Open'>) =>
  Layer.effect(Microphone)(
    Effect.map(Voice, (voice) => {
      const forget = (noteId: string) =>
        Effect.ignore(voice.notes.remove(noteId));
      const record = (talk: Talk) =>
        Effect.gen(function* () {
          const { talkId } = talk;
          const leave = self.send({ _tag: 'TalkLeft', talkId });
          yield* Effect.acquireRelease(
            self.send({ _tag: 'TalkBegan', talk }),
            () => leave,
          );
          const unkept = yield* Ref.make<string | null>(null);
          yield* Effect.addFinalizer(() =>
            Effect.flatMap(Ref.get(unkept), (noteId) =>
              noteId === null ? Effect.void : forget(noteId),
            ),
          );
          const note = yield* voice.record.pipe(
            Effect.retry({
              while: ({ reason }) => reason === 'Busy',
              ...UNTIL_THE_LAST_ONE_STOPPED,
            }),
          );
          yield* Ref.set(unkept, note.id);
          return {
            noteId: note.id,
            changes: note.changes.pipe(
              Stream.tap(({ state, ms, wave }) =>
                state === 'Recording'
                  ? self.send({ _tag: 'TalkHeard', talkId, ms, wave })
                  : Effect.void,
              ),
            ),
            stop: Effect.andThen(Effect.ignore(note.stop), leave),
            keep: Ref.set(unkept, null),
            lost: self
              .until(({ state }) => lostTo(state.talk, talkId) !== null)
              .pipe(
                Effect.map(
                  ({ state }) => lostTo(state.talk, talkId) ?? 'Taken',
                ),
              ),
          };
        });
      return { record, write: voice.notes.write, forget };
    }),
  );
