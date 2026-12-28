import type { Message, Part, Question, Reply } from './message.ts';

export const LIMIT = 4000;

export interface Context {
  readonly session: string;
  readonly limit: number;
}

export type Projected = Pick<Message, 'agent' | 'parts'>;

export interface Projector<Raw, Steer, End, Request, Answer> {
  readonly raw: (record: Raw, context: Context) => Projected | undefined;
  readonly steered: (native: Steer) => Part;
  readonly ended: (native: End) => ReadonlyArray<Part>;
  readonly question: (request: Request) => Question | undefined;
  readonly answer: (request: Request, reply: Reply) => Answer | undefined;
}
