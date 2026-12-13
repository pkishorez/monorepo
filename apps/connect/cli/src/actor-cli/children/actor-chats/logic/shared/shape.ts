import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Chats } from '../../../../../services/chats/contract/index.js';

const Input = Schema.Struct({ computerId: Schema.String });

const Local = Schema.Struct({ port: Schema.Finite, token: Schema.String });

const Live = Schema.Struct({
  plugin: Schema.String,
  chat: Schema.String,
  round: Schema.Finite,
  again: Schema.Boolean,
});

export const ChatsShape = Actor.define('Chats', {
  description:
    "This Computer's Chats: one child for each Chat whose turn runs now, started when the forwarded ChatsApi asks for a turn, and again for those a restart cut short",
  requires: [Chats],
  input: Input,
  props: { locals: Schema.Record(Schema.String, Schema.NullOr(Local)) },
  model: {
    ...Input.fields,
    live: Schema.Record(Schema.String, Live),
  },
  message: {
    TurnAsked: { plugin: Schema.String, chat: Schema.String },
    TurnsEnded: { key: Schema.String },
  },
});
