import { Schema } from 'effect';
import { Speed } from './speed.ts';

export const Place = Schema.Struct({ x: Schema.Number, y: Schema.Number });

export type Place = typeof Place.Type;

export const Kept = Schema.Struct({
  shown: Schema.Literals(['Closed', 'Open', 'Aside']),
  width: Schema.Number,
  button: Place,
  speed: Speed,
});

export type Kept = typeof Kept.Type;
