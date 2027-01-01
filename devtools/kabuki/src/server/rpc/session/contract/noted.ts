import { Schema } from 'effect';

export const NOTED_FLOWS_FILE = 'flows.json';

export const NotedFlows = Schema.Struct({
  flagged: Schema.NullOr(
    Schema.Struct({ at: Schema.Number, flows: Schema.Array(Schema.String) }),
  ).annotate({
    description:
      'The flows an agent says its work changed, by their ids, and when it said so',
  }),
  tested: Schema.Record(Schema.String, Schema.NullOr(Schema.String)).annotate({
    description:
      'The flows played against this build, by their ids, each with why it failed, or null',
  }),
});

export type NotedFlows = typeof NotedFlows.Type;

export const NO_NOTED_FLOWS: NotedFlows = { flagged: null, tested: {} };
