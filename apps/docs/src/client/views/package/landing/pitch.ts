import type { Shot } from '../../shared/big-picture/index.ts';

interface Gain {
  readonly title: string;
  readonly says: string;
  readonly picture: Shot;
}

export interface Pitch {
  readonly title: string;
  readonly says: string;
  readonly install: string;
  readonly picture: Shot;
  readonly gains: readonly Gain[];
  readonly goodFor: readonly string[];
  readonly notFor: readonly string[];
}
