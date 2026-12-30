import { Schema } from 'effect';
import {
  AgentKind,
  Effort,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const AgentRecord = EntityESchema.make('Agent', 'agentId', {
  list: Schema.Literal('all'),
  kind: Schema.Literals(['Claude', 'Codex']),
  name: Schema.String,
  home: Schema.String,
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Effort),
  addedAt: Schema.Finite,
  firstSince: Schema.NullOr(Schema.Finite),
  removedAt: Schema.NullOr(Schema.Finite),
})
  .evolve('v2', { kind: AgentKind }, (before) => before)
  .build();

export type AgentRecord = typeof AgentRecord.Type;
