import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Mcp,
  McpPick,
  type Part,
  WebTools,
} from '@kestack/connect-plugin-bot/api';
import { BotReplica } from '../../../../logic/shared/index.ts';

export type Tool = Extract<Part, { readonly _tag: 'Tool' }>;

const OneChat = Schema.Struct({ key: Schema.String, chat: Schema.String });

export const DeliverArgs = Schema.Struct({
  ...OneChat.fields,
  id: Schema.String,
  text: Schema.String,
});

export const RepickArgs = Schema.Struct({
  ...OneChat.fields,
  mcps: Schema.Array(McpPick),
  web: WebTools,
});

export const RetitleArgs = Schema.Struct({
  ...OneChat.fields,
  title: Schema.String,
});

export const OneChatArgs = OneChat;

export const ChatRow = Replica.read('ChatRow', {
  uses: [BotReplica],
  args: OneChat,
  query:
    ({ key, chat }) =>
    (q) =>
      q
        .from({ chat: BotReplica.at(key).chats })
        .where((row) => eq(row.chat.id, chat)),
});

export const ChatMessages = Replica.read('ChatMessages', {
  uses: [BotReplica],
  args: OneChat,
  query:
    ({ key, chat }) =>
    (q) =>
      q
        .from({ message: BotReplica.at(key).messages })
        .where(({ message }) => eq(message.chat, chat))
        .orderBy(({ message }) => message.createdAt, 'asc'),
});

export const Sheet = Schema.Literals(['none', 'tools', 'rename', 'delete']);

const Ended = <A extends Schema.Top>(args: A) => ({
  args,
  failed: Schema.NullOr(Schema.String),
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ChatShape = Actor.define('Chat', {
  description:
    'One chat with Claude Code on one bot Instance, as this device saved it: its messages as they stream in, a message sent, Claude stopped, its tools (web and MCPs) changed, renamed or deleted. Read-only while it or this device is offline.',
  requires: [PluginLinks, BotReplica],
  input: OneChat,
  props: Schema.Struct({
    computerName: Schema.String,
    block: Schema.NullOr(Schema.Literals(['Offline', 'Away', 'NotRunning'])),
    status: Schema.String,
    failed: Schema.Boolean,
    savedAt: Schema.NullOr(Schema.Finite),
  }),
  model: {
    key: Schema.String,
    chat: Schema.String,
    mcps: Schema.Array(Mcp),
    listed: Schema.Boolean,
    unlisted: Schema.NullOr(Schema.String),
    sheet: Sheet,
    saving: Schema.Boolean,
    sending: Schema.Array(Schema.String),
    delivered: Schema.NullOr(Schema.String),
    stopping: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  data: { chat: ChatRow.result, messages: ChatMessages.result },
  message: {
    McpsListed: { mcps: Schema.Array(Mcp) },
    McpsUnlisted: { reason: Schema.String },
    Sent: asked(
      { id: Schema.String, text: Schema.String },
      'Send this text to Claude in this chat; the id names the new message. Blank text, text sent while one is on its way, or while offline is refused',
    ),
    Stopped: asked({}, 'Stop the answer Claude is writing in this chat'),
    SheetOpened: asked(
      { sheet: Schema.Literals(['tools', 'rename', 'delete']) },
      'Open the tools this chat may use (web and MCPs), its rename field, or the question before deleting it',
    ),
    SheetClosed: asked({}, 'Close the open sheet without changing anything'),
    ToolsPicked: asked(
      { mcps: Schema.Array(McpPick), web: WebTools },
      'Let this chat use exactly these MCPs, and search the web or read web pages as `web` says, from its next message on',
    ),
    Renamed: asked({ title: Schema.String }, 'Give this chat a new title'),
    DeleteAsked: asked(
      {},
      'Delete this chat and its messages from its Instance, for good',
    ),
    ProblemDismissed: asked({}, 'Hide what went wrong with the last request'),
    Delivered: Ended(DeliverArgs),
    Repicked: Ended(RepickArgs),
    Retitled: Ended(RetitleArgs),
    Removed: Ended(OneChat),
    Cancelled: {},
    CancelFailed: { reason: Schema.String },
  },
  emits: { Deleted: {} },
});
