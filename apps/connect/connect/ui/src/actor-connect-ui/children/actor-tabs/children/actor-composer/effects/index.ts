import { Clock, Effect, Option, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { SendToChat, StartChat } from '../../../../../../replica/index.ts';
import { Microphone } from '../../../../../capabilities/microphone/contract/index.ts';
import { hear, orNotHeard, writeDown } from '../../../shared/index.ts';
import { Prompt } from '../shape.ts';
import type { ComposerShape } from '../shape.ts';
import { titleNow } from '../shared/index.ts';
import { notSent } from './not-sent.ts';

export {
  addFiles,
  bringFiles,
  findFile,
  removeFile,
  takeBack,
  waitToSend,
} from './files.ts';

type Self = SelfOf<typeof ComposerShape>;

const Sending = Schema.Struct({ account: Schema.String, prompt: Prompt });

const argsOf = ({ prompt, account }: typeof Sending.Type) =>
  Effect.map(Clock.currentTimeMillis, (now) => ({
    account,
    computer: prompt.computerId,
    chatId: prompt.chatId,
    promptId: prompt.promptId,
    text: prompt.text,
    at: now,
  }));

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

export const talk = (self: Self, talkId: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const { chatId, computer } = now.props;
    yield* hear(
      {
        talkId,
        title: titleNow(now),
        computerId: computer.computerId,
        chatId,
      },
      {
        until: self.until(({ state }) => state._tag === 'Finishing'),
        tell: self.send,
        notWritten: (problem, { keep }) =>
          Effect.andThen(keep, self.send({ _tag: 'NotWritten', ...problem })),
      },
    );
  });

export const rewrite = (self: Self, noteId: string) =>
  Effect.gen(function* () {
    const { write, forget } = yield* Microphone;
    const last = yield* writeDown(self.send, write(noteId));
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
  }).pipe(orNotHeard(self.send));
