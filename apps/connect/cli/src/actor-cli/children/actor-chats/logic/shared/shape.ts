import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Attention,
  ChatStatus,
  ModelChoice,
  Provider,
} from '@kestack/connect-plugin-contract/shared';
import { ChatRefused } from '@kestack/connect-cloud-contract/agent';
import { Chats } from '../../../../../services/chats/contract/index.js';

const Input = Schema.Struct({ computerId: Schema.String });

const Local = Schema.Struct({ port: Schema.Finite, token: Schema.String });

const Fresh = Schema.Struct({
  computer: Schema.String,
  target: Schema.String,
  model: ModelChoice,
  skill: Schema.NullOr(Schema.String),
  at: Schema.Finite,
});

const Held = Schema.Struct({
  plugin: Schema.String,
  chat: Schema.String,
  fresh: Schema.NullOr(Fresh),
  status: Schema.NullOr(ChatStatus),
});

const OfChat = { plugin: Schema.String, chat: Schema.String };

export const ChatsShape = Actor.define('Chats', {
  description:
    "This Computer's Chats: one child for each Chat in use since ke-connect started, those a restart cut short among them, each the one owner of its log in chats.db",
  requires: [Chats],
  input: Input,
  props: {
    locals: Schema.Record(Schema.String, Schema.NullOr(Local)),
    off: Schema.Array(Provider),
  },
  model: {
    ...Input.fields,
    chats: Schema.Record(Schema.String, Held),
    attention: Schema.Record(Schema.String, Attention),
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: {
      cutShort: Schema.Array(Schema.Struct(OfChat)),
      attention: Schema.Array(Attention),
    },
    ChatAsked: { ...OfChat, fresh: Fresh },
    Woken: OfChat,
    Noticed: {
      key: Schema.String,
      status: ChatStatus,
      unseen: Schema.Boolean,
      at: Schema.Finite,
    },
    Missing: { key: Schema.String },
  },
  operations: {
    start: {
      args: {
        plugin: Schema.String,
        target: Schema.String,
        model: ModelChoice,
        skill: Schema.NullOr(Schema.String),
      },
      result: Schema.Struct({ chat: Schema.String }),
      error: ChatRefused,
    },
    wake: { args: OfChat, result: Schema.Void },
  },
});
