import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { McpPick, WebTools } from '../../../../../../contract/index.ts';
import { Agent } from '../../../../../services/agent/contract/index.ts';
import { Chats } from '../../../../capabilities/chats/contract/index.ts';
import { Mcps } from '../../../../capabilities/mcps/contract/index.ts';

const Asked = Schema.Struct({
  chat: Schema.String,
  answer: Schema.String,
  prompt: Schema.String,
  mcps: Schema.Array(McpPick),
  web: WebTools,
});

export const ChatShape = Actor.define('Chat', {
  description:
    'One Chat being answered: Claude Code runs on its prompt with the web tools and the MCPs it may use, and the reply streams into its assistant Message until it ends or is stopped.',
  requires: [Agent, Chats, Mcps],
  input: Asked,
  props: { stopping: Schema.Boolean },
  model: Asked,
  message: { Ended: {} },
  emits: { Answered: {} },
});
