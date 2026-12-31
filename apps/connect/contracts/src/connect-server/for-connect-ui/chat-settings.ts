import { Schema } from 'effect';
import { Effort } from './agents.ts';
import type { AgentSeen } from './agents.ts';

const Model = {
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Effort),
};

const Pace = { speed: Schema.NullOr(Schema.String) };

export const ChatSettings = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal('Claude'), ...Model, ...Pace }),
  Schema.Struct({
    _tag: Schema.Literal('Codex'),
    ...Model,
    ...Pace,
    webSearch: Schema.NullOr(Schema.Boolean),
  }),
  Schema.Struct({ _tag: Schema.Literal('Antigravity'), ...Model }),
]);

export const firstSettings = ({
  kind,
  model,
  effort,
}: Pick<AgentSeen, 'kind' | 'model' | 'effort'>): ChatSettings => {
  switch (kind) {
    case 'Claude':
      return { _tag: kind, model, effort, speed: null };
    case 'Codex':
      return { _tag: kind, model, effort, speed: null, webSearch: null };
    case 'Antigravity':
      return { _tag: kind, model, effort };
  }
};

export type ChatSettings = typeof ChatSettings.Type;
