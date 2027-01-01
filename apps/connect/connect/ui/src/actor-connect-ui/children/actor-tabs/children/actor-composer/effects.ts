import { Clock, Effect, Equal, Option, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import type { NoteNow } from '@kestack/plugin-voice';
import { SendToChat, StartChat } from '../../../../../replica/index.ts';
import { Microphone } from '../../../../capabilities/microphone/contract/index.ts';
import type { Recording } from '../../../../capabilities/microphone/contract/index.ts';
import { Prompt } from './shape.ts';
import type { ComposerShape } from './shape.ts';
import { titleNow } from './shared/index.ts';

type Self = SelfOf<typeof ComposerShape>;

const At = {
  account: Schema.String,
  address: Schema.String,
  key: Schema.String,
};

const Sending = Schema.Struct({ ...At, prompt: Prompt });

const argsOf = ({ prompt, ...at }: typeof Sending.Type) =>
  Effect.map(Clock.currentTimeMillis, (now) => ({
    ...at,
    computer: prompt.computerId,
    chatId: prompt.chatId,
    promptId: prompt.promptId,
    text: prompt.text,
    at: now,
  }));

const notSent =
  (prompt: Prompt) =>
  ({ message }: { readonly message: string }) =>
    Effect.succeed({ _tag: 'NotSent', ...prompt, why: message } as const);

export const startChat = Command.make('startChat', {
  args: Sending,
  run: (sending) =>
    Effect.gen(function* () {
      const { agentId, settings, without, promptId } = sending.prompt;
      const args = yield* argsOf(sending);
      yield* StartChat.effect.run({ ...args, agentId, settings, without });
      return { _tag: 'Started', promptId } as const;
    }).pipe(Effect.catch(notSent(sending.prompt))),
});

export const sendPrompt = Command.make('sendPrompt', {
  args: Sending,
  run: (sending) =>
    Effect.gen(function* () {
      yield* SendToChat.effect.run(yield* argsOf(sending));
      return { _tag: 'Sent', promptId: sending.prompt.promptId } as const;
    }).pipe(Effect.catch(notSent(sending.prompt))),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({ noteId: Schema.String }),
  run: ({ noteId }) =>
    Effect.gen(function* () {
      yield* (yield* Microphone).forget(noteId);
      return { _tag: 'Changed' } as const;
    }),
});

export const arrived = (self: Self, promptId: string) =>
  self.send({ _tag: 'Arrived', promptId });

const saidIn = ({ words, draft, preparing }: NoteNow) => ({
  words,
  draft,
  preparing,
});

const writeDown = <E>(self: Self, changes: Stream.Stream<NoteNow, E>) =>
  Effect.suspend(() => {
    let told: ReturnType<typeof saidIn> | null = null;
    return changes.pipe(
      Stream.tap((now) => {
        const said = saidIn(now);
        if (Equal.equals(said, told)) return Effect.void;
        told = said;
        return self.send({ _tag: 'Heard', ...said });
      }),
      Stream.runLast,
    );
  });

const orNotHeard = (self: Self) =>
  Effect.catchDefect((defect: unknown) =>
    self.send({ _tag: 'NotHeard', why: String(defect) }),
  );

const notWritten = (
  self: Self,
  { noteId, keep }: Pick<Recording, 'noteId' | 'keep'>,
  why: string,
) =>
  Effect.gen(function* () {
    yield* keep;
    const { state } = yield* self.get;
    const words = 'draft' in state ? [...state.words, ...state.draft] : [];
    yield* self.send({ _tag: 'NotWritten', noteId, why, words });
  });

export const talk = (self: Self, talkId: string) =>
  Effect.gen(function* () {
    const { record } = yield* Microphone;
    const now = yield* self.get;
    const { chatId, computer } = now.props;
    const recording = yield* record({
      talkId,
      title: titleNow(now),
      computerId: computer.computerId,
      chatId,
    });
    yield* recording.lost.pipe(
      Effect.flatMap((how) =>
        self.send({
          _tag: how === 'Taken' ? 'MicrophoneTaken' : 'DropAsked',
        }),
      ),
      Effect.forkScoped,
    );
    const stopping = self
      .until(({ state }) => state._tag === 'Finishing')
      .pipe(Effect.andThen(recording.stop), Effect.andThen(Effect.never));
    const last = yield* Effect.raceFirst(
      writeDown(self, recording.changes),
      stopping,
    ).pipe(
      Effect.catch(({ why }) =>
        Effect.as(notWritten(self, recording, why), null),
      ),
    );
    if (last === null) return;
    const words = Option.match(last, {
      onNone: () => [],
      onSome: (note) => note.words,
    });
    const why = Option.match(last, {
      onNone: () => null,
      onSome: ({ problem }) => problem,
    });
    if (why !== null) return yield* notWritten(self, recording, why);
    yield* self.send({
      _tag: 'Written',
      words,
      isCutOff: Option.exists(last, ({ state }) => state === 'Interrupted'),
    });
  }).pipe(
    Effect.scoped,
    Effect.catch(({ why }) => self.send({ _tag: 'NotHeard', why })),
    orNotHeard(self),
  );

export const rewrite = (self: Self, noteId: string) =>
  Effect.gen(function* () {
    const { write, forget } = yield* Microphone;
    const last = yield* writeDown(self, write(noteId));
    if (Option.isNone(last) || last.value.problem !== null) {
      yield* self.send({
        _tag: 'NotWritten',
        noteId,
        why: Option.match(last, {
          onNone: () => 'The recording is not there any more.',
          onSome: ({ problem }) => problem ?? '',
        }),
        words: Option.match(last, {
          onNone: () => [],
          onSome: ({ words }) => words,
        }),
      });
      return;
    }
    yield* forget(noteId);
    yield* self.send({
      _tag: 'Written',
      words: last.value.words,
      isCutOff: false,
    });
  }).pipe(orNotHeard(self));
