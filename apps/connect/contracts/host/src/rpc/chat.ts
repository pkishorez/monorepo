import { Effect, Schema, Stream } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  ApprovalId,
  ChatEventWire,
  ChatId,
  ChatInfo,
  ChatText,
  ChoicesComputer,
  ModelChoice,
  Notes,
} from '@kestack/connect-plugin-contract/shared';
import { HostRefused, Id } from './refused.js';

export const StartChat = Schema.Struct({
  computer: Id,
  target: Id,
  model: ModelChoice,
  text: ChatText,
});
export type StartChat = typeof StartChat.Type;

export const ChatAt = Schema.Struct({ computer: Id, chat: ChatId });
export type ChatAt = typeof ChatAt.Type;

export const SendChat = Schema.Struct({
  ...ChatAt.fields,
  text: ChatText,
  model: Schema.optionalKey(ModelChoice),
});
export type SendChat = typeof SendChat.Type;

export const AnswerApproval = Schema.Struct({
  ...ChatAt.fields,
  approval: ApprovalId,
  approve: Schema.Boolean,
});
export type AnswerApproval = typeof AnswerApproval.Type;

export const ChatRpc = RpcGroup.make(
  Rpc.make('ChatChoices', {
    success: Schema.Array(ChoicesComputer),
    error: HostRefused,
  }),
  Rpc.make('Chats', {
    success: Schema.Array(ChatInfo),
    error: HostRefused,
  }),
  Rpc.make('ChatStart', {
    payload: StartChat,
    success: ChatEventWire,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('ChatSend', {
    payload: SendChat,
    success: ChatEventWire,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('ChatOpen', {
    payload: ChatAt,
    success: ChatEventWire,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('ChatRespond', {
    payload: AnswerApproval,
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('ChatCancel', {
    payload: ChatAt,
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('ChatNotes', {
    payload: { computer: Id },
    success: Notes,
    error: HostRefused,
  }),
);

export const noChat = (why: string) => {
  const refused = () => Effect.fail(new HostRefused({ why }));
  const streamRefused = () => Stream.fail(new HostRefused({ why }));
  return {
    ChatChoices: refused,
    Chats: refused,
    ChatStart: streamRefused,
    ChatSend: streamRefused,
    ChatOpen: streamRefused,
    ChatRespond: refused,
    ChatCancel: refused,
    ChatNotes: refused,
  } as const;
};
