import { Schema } from 'effect';
import type { TabClient } from './wire.ts';

const Client = Schema.declare(
  (value: unknown): value is TabClient =>
    typeof value === 'object' && value !== null,
).annotate({ description: 'The calls of the page at the other end of a line' });

export const LineId = Schema.String.annotate({ examples: ['first', 'second'] });

export const SessionKind = Schema.Literals(['Page', 'Program']);
export type SessionKind = typeof SessionKind.Type;

export const SESSION_KINDS = {
  Page: 'web page',
  Program: 'program',
} as const satisfies Record<SessionKind, string>;

export const Line = Schema.Struct({
  id: LineId,
  name: Schema.String,
  app: Schema.String,
  kind: SessionKind,
  isOnFakes: Schema.Boolean,
  environment: Schema.String,
  url: Schema.String,
  origin: Schema.NullOr(Schema.String),
  connectedAt: Schema.Number,
  client: Client,
}).annotate({
  description: 'One socket a page or a program dialed DevTools on',
});
export type Line = typeof Line.Type;
