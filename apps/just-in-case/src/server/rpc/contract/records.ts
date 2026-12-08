import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const WAITS = [7, 30, 90] as const;

export const WaitDays = Schema.Literals(WAITS);
export type WaitDays = typeof WaitDays.Type;

export const DEFAULT_WAIT: WaitDays = 30;

export const Letter = EntityESchema.make('Letter', 'id', {
  account: Schema.String,
  to: Schema.String,
  body: Schema.String,
  link: Schema.String,
  writtenAt: Schema.Finite,
}).build();
export type Letter = typeof Letter.Type;

export const Pulse = Schema.Struct({
  account: Schema.String,
  name: Schema.String,
  lastSeen: Schema.Finite,
  waitDays: WaitDays,
});
export type Pulse = typeof Pulse.Type;

export const Envelope = Schema.TaggedUnion({
  Sealed: {
    from: Schema.String,
    to: Schema.String,
    lastSeen: Schema.Finite,
    opensAt: Schema.Finite,
  },
  Opened: {
    from: Schema.String,
    to: Schema.String,
    body: Schema.String,
    writtenAt: Schema.Finite,
  },
});
export type Envelope = typeof Envelope.Type;

export class LinkNotFound extends Schema.TaggedError<LinkNotFound>()(
  'LinkNotFound',
  { link: Schema.String },
) {}
