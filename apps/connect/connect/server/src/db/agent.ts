import { Schema } from 'effect';
import { Effort } from '@kestack/connect-contracts/connect-server/for-connect-ui';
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
  .evolve(
    'v2',
    { kind: Schema.Literals(['Claude', 'Codex', 'Antigravity']) },
    (before) => before,
  )
  .evolve(
    'v3',
    {
      kind: null,
      model: null,
      effort: null,
      firstSince: null,
      provider: Schema.String,
    },
    ({
      kind,
      model: _model,
      effort: _effort,
      firstSince: _first,
      ...kept
    }) => ({
      ...kept,
      provider: kind.toLowerCase(),
    }),
  )
  .build();

export type AgentRecord = typeof AgentRecord.Type;
