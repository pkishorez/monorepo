import { Clock, Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { feedback } from '@kestack/web-platform/ui/foundations';
import {
  ChatGroup,
  SendToChat,
  StartChat,
} from '../../../../../replica/index.ts';
import type { ChatSettings } from '../../../../../replica/index.ts';
import type { AssistantShape } from './shape.ts';
import { chatsSeen } from './shared/index.ts';

type Self = SelfOf<typeof AssistantShape>;

export const ask = () => Effect.sync(() => feedback('ask'));

const { at: _, ...NewChat } = StartChat.args.fields;

const notSent =
  (asked: {
    readonly chatId: string;
    readonly promptId: string;
    readonly text: string;
    readonly agentId: string;
    readonly settings: ChatSettings;
    readonly without: ReadonlyArray<string>;
  }) =>
  ({ message }: { readonly message: string }) =>
    Effect.succeed({
      _tag: 'NotSent',
      chatId: asked.chatId,
      promptId: asked.promptId,
      text: asked.text,
      agentId: asked.agentId,
      settings: asked.settings,
      without: asked.without,
      why: message,
    } as const);

export const startChat = Command.make('startChat', {
  args: Schema.Struct(NewChat),
  run: (chat) =>
    Effect.gen(function* () {
      const at = yield* Clock.currentTimeMillis;
      yield* StartChat.effect.run({ ...chat, at });
      return { _tag: 'Started', chatId: chat.chatId } as const;
    }).pipe(Effect.catch(notSent(chat))),
});

export const sendPrompt = Command.make('sendPrompt', {
  args: Schema.Struct(NewChat),
  run: ({ agentId, settings, without, ...prompt }) =>
    Effect.gen(function* () {
      const at = yield* Clock.currentTimeMillis;
      yield* SendToChat.effect.run({ ...prompt, at });
      return { _tag: 'Done' } as const;
    }).pipe(Effect.catch(notSent({ ...prompt, agentId, settings, without }))),
});

export const arrived = (self: Self, promptId: string) =>
  self.send({ _tag: 'Arrived', promptId });

export const forgetChats = (self: Self) =>
  Effect.gen(function* () {
    const { props, data } = yield* self.get;
    yield* ChatGroup.effect.keep(
      { account: props.account.id, computer: props.computer.computerId },
      chatsSeen({ data }).map(({ chatId }) => chatId),
    );
  }).pipe(Effect.ignoreCause({ log: true }));
