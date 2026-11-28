import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks, PluginStatus } from '@kestack/connect/plugin';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Computer = typeof Computer.Type;

export const TodosShape = Actor.define('Todos', {
  description:
    "The todos Plugin's screen: one list per Computer that runs it, each that Computer's own to-dos.",
  requires: [PluginLinks],
  model: { computers: Schema.Array(Computer), heard: Schema.Boolean },
  message: { ComputersChanged: { computers: Schema.Array(Computer) } },
});
