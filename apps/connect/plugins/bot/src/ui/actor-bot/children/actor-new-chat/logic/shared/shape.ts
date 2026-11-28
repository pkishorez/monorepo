import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Replicas } from '@kestack/std-toolkit/replica';
import {
  Mcp,
  McpPick,
} from '../../../../../../server/rpc/bot/contract/index.ts';
import { Computer } from '../../../../logic/shared/index.ts';

export const CreateArgs = Schema.Struct({
  computer: Schema.String,
  id: Schema.String,
  mcps: Schema.Array(McpPick),
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const NewChatShape = Actor.define('NewChat', {
  description:
    'A new chat being set up: first the Computer it runs on, skipped when only one runs bot, then the MCPs it may use, then started.',
  requires: [PluginLinks, Replicas],
  input: Schema.Struct({ id: Schema.String }),
  props: Schema.Struct({ computers: Schema.Array(Computer) }),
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
    ComputerPicked: asked(
      { computer: Schema.String },
      'Run the new chat on this Computer, by its id; it must be online',
    ),
    ComputerUnpicked: asked({}, 'Go back to picking the Computer'),
    McpsListed: { mcps: Schema.Array(Mcp) },
    McpsUnlisted: { reason: Schema.String },
    StartAsked: asked(
      { mcps: Schema.Array(McpPick) },
      'Start the chat on the picked Computer with these MCPs; none makes a plain chat',
    ),
    Dismissed: asked({}, 'Leave without starting a chat'),
    Created: { args: CreateArgs, failed: Schema.NullOr(Schema.String) },
  },
  emits: {
    Started: { computer: Schema.String, session: Schema.String },
    Abandoned: {},
  },
});
