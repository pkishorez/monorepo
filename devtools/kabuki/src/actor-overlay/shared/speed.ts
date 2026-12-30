import { Schema } from 'effect';

export const Speed = Schema.Literals([0, 0.5, 1, 3]);

export type Speed = typeof Speed.Type;
