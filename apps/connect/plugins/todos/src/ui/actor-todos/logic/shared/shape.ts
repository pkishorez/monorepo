import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks, PluginStatus } from '@kestack/connect/plugin';

export const Instance = Schema.Struct({
  id: Schema.String,
  computer: Schema.String,
  name: Schema.String,
  label: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Instance = typeof Instance.Type;

export const TodosShape = Actor.define('Todos', {
  description:
    "The todos Plugin's screen: the to-dos of one Instance at a time, the first one reachable when it was first heard, until another is picked.",
  requires: [PluginLinks],
  model: {
    instances: Schema.Array(Instance),
    heard: Schema.Boolean,
    picked: Schema.NullOr(Schema.String),
  },
  message: {
    InstancesChanged: { instances: Schema.Array(Instance) },
    Picked: Schema.Struct({ instance: Schema.String }).annotate({
      description:
        'Use todos on this Instance, by its id; each Instance keeps its own list',
    }),
  },
});
