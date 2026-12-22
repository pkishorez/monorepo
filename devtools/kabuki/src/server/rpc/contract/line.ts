import { Schema } from 'effect';
import type { TabClient } from './wire.ts';

const Client = Schema.declare(
  (value: unknown): value is TabClient =>
    typeof value === 'object' && value !== null,
).annotate({ description: 'The calls of the page at the other end of a line' });

export const LineId = Schema.String.annotate({ examples: ['first', 'second'] });

export const Line = Schema.Struct({
  id: LineId,
  name: Schema.String,
  app: Schema.String,
  environment: Schema.String,
  url: Schema.String,
  origin: Schema.NullOr(Schema.String),
  connectedAt: Schema.Number,
  client: Client,
}).annotate({ description: 'One socket a page dialed DevTools on' });
export type Line = typeof Line.Type;
