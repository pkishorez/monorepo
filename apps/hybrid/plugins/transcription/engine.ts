import type { Word } from './timeline.ts';

export interface Part {
  id: string;
  from: number;
  to: number;
  first: boolean;
  last: boolean;
}
export interface Said {
  words: readonly Word[];
  draft: readonly Word[];
}
export interface Engine {
  readonly name: string;
  readonly progress: () => number;
  readonly warm: () => void;
  readonly hear: (part: Part) => Promise<Said>;
  readonly close: () => void;
}
