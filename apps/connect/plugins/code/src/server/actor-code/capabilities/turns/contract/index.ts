import { Context, type Effect } from 'effect';
import type { Status } from '../../../logic/shared/index.ts';

export class Turns extends Context.Service<Turns, TurnsService>()(
  'Code/capability/Turns',
) {}

export interface TurnsService {
  readonly started: (session: string, native: string) => Effect.Effect<void>;
  readonly refused: (session: string, why: string) => Effect.Effect<void>;
  readonly ended: (session: string, status: Status) => Effect.Effect<void>;
  readonly steerTaken: (session: string) => Effect.Effect<void>;
  readonly turnRead: (session: string) => Effect.Effect<void>;
  readonly steerRead: (session: string) => Effect.Effect<void>;
  readonly asked: (
    session: string,
    ids: ReadonlyArray<string>,
  ) => Effect.Effect<void>;
}
