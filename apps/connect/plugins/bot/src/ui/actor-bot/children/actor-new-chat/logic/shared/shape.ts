import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Mcp, McpPick, WebTools } from '@kestack/connect-plugin-bot/api';
import { BotReplica, Instance } from '../../../../logic/shared/index.ts';

export const CreateArgs = Schema.Struct({
  key: Schema.String,
  id: Schema.String,
  mcps: Schema.Array(McpPick),
  web: WebTools,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const NewChatShape = Actor.define('NewChat', {
  description:
    'A new chat being set up: the bot Instance it runs on, the first Ready one until another is picked, and the tools it may use: the web and MCPs.',
  requires: [PluginLinks, BotReplica],
  input: Schema.Struct({ id: Schema.String }),
  props: Schema.Struct({
    instances: Schema.Array(Instance),
    online: Schema.Boolean,
  }),
  model: {
    id: Schema.String,
    picked: Schema.NullOr(Schema.String),
    mcps: Schema.Array(Mcp),
    listed: Schema.Boolean,
    unlisted: Schema.NullOr(Schema.String),
    creating: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    InstancePicked: asked(
      { key: Schema.String },
      'Run the new chat on this bot Instance, by `<computer>/<instance>`; it must be Ready',
    ),
    McpsListed: { mcps: Schema.Array(Mcp) },
    McpsUnlisted: { reason: Schema.String },
    StartAsked: asked(
      { mcps: Schema.Array(McpPick), web: WebTools },
      'Start the chat on the picked Instance with these MCPs, searching the web or reading web pages as `web` says; no MCPs and no web makes a plain chat',
    ),
    Dismissed: asked(
      {},
      'Leave without starting a chat; refused while it is being started',
    ),
    Created: { args: CreateArgs, failed: Schema.NullOr(Schema.String) },
  },
  emits: {
    Started: { key: Schema.String, chat: Schema.String },
    Abandoned: {},
  },
});
