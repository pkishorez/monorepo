import { Clock, Effect, Layer, Ref, Schedule, Stream } from 'effect';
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

const LEFT_BEHIND_MS = 24 * 60 * 60 * 1000;

export const microphoneLayer = (self: SelfOf<typeof ConnectUiShape, 'Open'>) =>
  Layer.effect(Microphone)(
    Effect.gen(function* () {
      const voice = yield* Voice;
      const forget = (noteId: string) =>
        Effect.ignore(voice.notes.remove(noteId));
      const tidyUp = Effect.gen(function* () {
        const running = yield* voice.current;
        if (running !== null) {
          yield* running.stop;
          yield* forget(running.id);
        }
        const now = yield* Clock.currentTimeMillis;
        for (const { id, created } of yield* voice.notes.list)
          if (now - created > LEFT_BEHIND_MS) yield* forget(id);
      });
      yield* Effect.forkScoped(Effect.ignore(tidyUp));
      const record = (talkId: string, leave: Effect.Effect<void>) =>
        Effect.gen(function* () {
          const id = crypto.randomUUID();
          const unkept = yield* Ref.make<string | null>(id);
          yield* Effect.addFinalizer(() =>
            Effect.flatMap(Ref.get(unkept), (noteId) =>
              noteId === null ? Effect.void : forget(noteId),
            ),
          );
          const { who } = (yield* self.get).state;
          const note = yield* voice.record({ owner: who.account.id, id }).pipe(
            Effect.retry({
              while: ({ reason }) => reason === 'Busy',
              ...UNTIL_THE_LAST_ONE_STOPPED,
            }),
            Effect.tapError(() => Ref.set(unkept, null)),
          );
          return {
            noteId: note.id,
            changes: note.changes.pipe(
              Stream.tap(({ state, ms, wave }) => {
                if (state === 'Recording')
                  return self.send({ _tag: 'TalkHeard', talkId, ms, wave });
                return state === 'Paused' ? note.stop : Effect.void;
              }),
              Stream.mapAccum(
                () => false,
                (wasPaused, now) => {
                  const isCut = wasPaused || now.state === 'Paused';
                  return [
                    isCut,
                    [isCut ? { ...now, state: 'Interrupted' as const } : now],
                  ];
                },
              ),
            ),
            stop: Effect.andThen(note.stop, leave),
            keep: Ref.set(unkept, null),
          };
        });
      const take = (talk: Talk) =>
        Effect.gen(function* () {
          const { talkId } = talk;
          const leave = self.send({ _tag: 'TalkLeft', talkId });
          yield* Effect.acquireRelease(
            self.send({ _tag: 'TalkBegan', talk }),
            () => leave,
          );
          return {
            record: record(talkId, leave),
            lost: self
              .until(({ state }) => lostTo(state.talk, talkId) !== null)
              .pipe(
                Effect.map(
                  ({ state }) => lostTo(state.talk, talkId) ?? 'Taken',
                ),
              ),
          };
        });
      return { take, write: voice.notes.write, forget };
    }),
  );
