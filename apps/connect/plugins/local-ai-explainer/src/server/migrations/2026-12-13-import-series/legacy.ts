import { Schema } from 'effect';

export const Request = Schema.Struct({
  topic: Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(500)),
  agent: Schema.Literals(['codex', 'claude']),
  model: Schema.Trim.check(Schema.isMaxLength(120)).annotate({
    description:
      'Model ID supported by the chosen agent, or an empty string for its default.',
  }),
  voice: Schema.Literals(['kokoro', 'gemini']),
});
export type Request = typeof Request.Type;
export const Series = Schema.Struct({
  ...Request.fields,
  id: Schema.String,
  createdAt: Schema.Finite,
  state: Schema.Literals(['queued', 'working', 'ready', 'failed']),
  progress: Schema.String,
  sources: Schema.Array(Schema.String),
  lessons: Schema.Array(
    Schema.Struct({
      title: Schema.String,
      url: Schema.NullOr(Schema.String),
      transcript: Schema.String,
    }),
  ),
});
export type Series = typeof Series.Type;
