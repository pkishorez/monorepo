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
    "The todos Plugin's screen: the to-dos of one Computer at a time, the first one reachable when it was first heard, until another is picked.",
  requires: [PluginLinks],
  model: {
    computers: Schema.Array(Computer),
    heard: Schema.Boolean,
    picked: Schema.NullOr(Schema.String),
  },
  message: {
    ComputersChanged: { computers: Schema.Array(Computer) },
    Picked: Schema.Struct({ computer: Schema.String }).annotate({
      description:
        'Use todos on this Computer, by its id; each Computer keeps its own list',
    }),
  },
});
