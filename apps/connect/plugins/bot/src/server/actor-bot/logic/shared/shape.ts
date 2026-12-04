import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectServerHost, Directory } from '@kestack/connect-plugin';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  Chat,
  ChatBusy,
  ChatNotFound,
  Mcp,
  McpPick,
  Message,
  Title,
  WebTools,
} from '../../../../contract/index.ts';
import { botTable } from '../../../db/index.ts';

const Reply = Schema.Struct({
  chat: Schema.String,
  answer: Schema.String,
  prompt: Schema.String,
  mcps: Schema.Array(McpPick),
  web: WebTools,
  phase: Schema.Literals(['claimed', 'answering', 'stopping']),
});

const Id = Schema.NonEmptyString;

export const BotShape = Actor.define('Bot', {
  description:
    'The bot Plugin Server: keeps every Chat and its Messages in the table, follows the Directory for the MCPs a Chat may use, and answers each Chat sent a prompt with Claude Code.',
  requires: [StdTableService(botTable.logicalName), ConnectServerHost],
  state: { Opening: {}, Open: {}, Failed: { why: Schema.String } },
  model: {
    replies: Schema.Array(Reply),
    writes: Schema.Finite,
  },
  data: { directory: { schema: Directory } },
  message: {
    Opened: {},
    OpenFailed: { why: Schema.String },
    Wrote: {},
    Claimed: { reply: Reply },
    Written: { chat: Schema.String },
    Released: { chat: Schema.String, answer: Schema.String },
    Stopping: { chat: Schema.String },
    Answered: { chat: Schema.String },
  },
  operations: {
    mcps: { stream: Schema.Array(Mcp) },
    chats: {
      args: { after: Schema.NullOr(Chat.entity) },
      stream: Schema.Array(Chat.entity),
    },
    messages: {
      args: { chat: Id, after: Schema.NullOr(Message.entity) },
      stream: Schema.Array(Message.entity),
    },
    create: {
      args: { id: Id, mcps: Schema.Array(McpPick), web: WebTools },
      result: Chat.entity,
    },
    rename: {
      args: { chat: Id, title: Title },
      result: Chat.entity,
      error: ChatNotFound,
    },
    delete: { args: { chat: Id }, result: Schema.Void, error: ChatNotFound },
    send: {
      args: { chat: Id, id: Id, text: Schema.String },
      result: Message.entity,
      error: Schema.Union([ChatNotFound, ChatBusy]),
    },
    setMcps: {
      args: { chat: Id, mcps: Schema.Array(McpPick) },
      result: Chat.entity,
      error: ChatNotFound,
    },
    setWeb: {
      args: { chat: Id, web: WebTools },
      result: Chat.entity,
      error: ChatNotFound,
    },
    cancel: { args: { chat: Id }, result: Schema.Void, error: ChatNotFound },
  },
});
