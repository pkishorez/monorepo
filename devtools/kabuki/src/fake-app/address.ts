export const SCENE = 'scene';

export const MOVE = 'move';

export const FLOW = 'flow';

export const ANSWER = 'kabuki-played';

export interface Answer {
  readonly problem: string | null;
  readonly moves: ReadonlyArray<MoveOffered>;
}

export interface MoveOffered {
  readonly id: string;
  readonly steps: ReadonlyArray<string>;
}
