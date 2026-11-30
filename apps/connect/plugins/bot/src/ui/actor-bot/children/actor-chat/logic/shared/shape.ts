import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Mcp,
  McpPick,
} from '../../../../../../server/rpc/bot/contract/index.ts';
import type { Part } from '../../../../../../server/rpc/bot/contract/index.ts';
import { BotReplica } from '../../../../logic/shared/index.ts';

export type Tool = Extract<Part, { readonly _tag: 'Tool' }>;

export const DeliverArgs = Schema.Struct({
  computer: Schema.String,
  session: Schema.String,
  id: Schema.String,
  text: Schema.String,
});

export const RepickArgs = Schema.Struct({
  computer: Schema.String,
  session: Schema.String,
  mcps: Schema.Array(McpPick),
});

const OneChat = Schema.Struct({
  computer: Schema.String,
  session: Schema.String,
});

export const ChatSession = Replica.read('ChatSession', {
  uses: [BotReplica],
  args: OneChat,
  query:
    ({ computer, session }) =>
    (q) =>
      q
        .from({ session: BotReplica.at(computer).sessions })
        .where((row) => eq(row.session.id, session)),
});

export const ChatMessages = Replica.read('ChatMessages', {
  uses: [BotReplica],
  args: OneChat,
  query:
    ({ computer, session }) =>
    (q) =>
      q
        .from({ message: BotReplica.at(computer).messages })
        .where(({ message }) => eq(message.session, session))
        .orderBy(({ message }) => message.createdAt, 'asc'),
});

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
    'One chat with Claude Code on one Computer: its messages as they stream in, a message to send, Claude stopped mid-answer, and the MCPs it may use changed.',
  requires: [PluginLinks, BotReplica],
  input: OneChat,
  props: Schema.Struct({ computerName: Schema.String }),
  model: {
    computer: Schema.String,
    session: Schema.String,
    mcps: Schema.Array(Mcp),
    listed: Schema.Boolean,
    unlisted: Schema.NullOr(Schema.String),
    editing: Schema.Boolean,
    saving: Schema.Boolean,
    sending: Schema.Array(Schema.String),
    delivered: Schema.NullOr(Schema.String),
    stopping: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    McpsListed: { mcps: Schema.Array(Mcp) },
    McpsUnlisted: { reason: Schema.String },
    Sent: asked(
      { id: Schema.String, text: Schema.String },
      'Send this text to Claude in this chat; the id names the new message, and blank text, or text sent while one is still on its way, is ignored',
    ),
    Stopped: asked({}, 'Stop the answer Claude is writing in this chat'),
    EditOpened: asked(
      {},
      'Show every MCP this chat could use, to change which it may',
    ),
    EditClosed: asked({}, 'Close the MCPs without changing them'),
    McpsPicked: asked(
      { mcps: Schema.Array(McpPick) },
      'Let this chat use exactly these MCPs from its next message on; none makes it a plain chat',
    ),
    Left: asked({}, 'Leave this chat for the list of chats'),
    ProblemDismissed: asked({}, 'Hide what went wrong with the last request'),
    Delivered: Ended(DeliverArgs),
    Repicked: Ended(RepickArgs),
    Cancelled: {},
    CancelFailed: { reason: Schema.String },
  },
  emits: { Closed: {} },
  data: { session: ChatSession.result, messages: ChatMessages.result },
});
