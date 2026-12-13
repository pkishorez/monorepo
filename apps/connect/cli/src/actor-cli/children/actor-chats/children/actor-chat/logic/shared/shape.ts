import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Agents } from '../../../../../../../services/agents/contract/index.js';
import { Chats } from '../../../../../../../services/chats/contract/index.js';
import { Door } from '../../../../../../../services/door/contract/index.js';
import { Target } from '../../../../../../../services/target/contract/index.js';

const Input = Schema.Struct({
  plugin: Schema.String,
  chat: Schema.String,
  computerId: Schema.String,
});

export const ChatShape = Actor.define('Chat', {
  description:
    'One Chat while its turns run: the agent on its model, behind its Door, until nothing is left to tell it',
  requires: [Chats, Agents, Door, Target],
  input: Input,
  props: {
    local: Schema.NullOr(
      Schema.Struct({ port: Schema.Finite, token: Schema.String }),
    ),
  },
  model: { ...Input.fields, turns: Schema.Finite },
  state: { Running: {}, Done: {} },
  message: {
    TurnRan: {},
    TurnsDone: {},
  },
  emits: { TurnsEnded: {} },
});
