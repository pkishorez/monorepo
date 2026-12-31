import { Schema } from 'effect';

export const FlowSound = Schema.Literals(['down', 'up', 'key']);
export type FlowSound = typeof FlowSound.Type;

export interface Note {
  readonly from: number;
  readonly to: number;
  readonly lasts: number;
  readonly loud: number;
}

export const NOTES: Readonly<Record<FlowSound, Note>> = {
  down: { from: 900, to: 560, lasts: 0.045, loud: 0.079 },
  up: { from: 1150, to: 840, lasts: 0.04, loud: 0.036 },
  key: { from: 560, to: 300, lasts: 0.045, loud: 0.03 },
};

export const NOTE_SHAPE = { rise: 0.003, fall: 0.03, silent: 0.0001 };
