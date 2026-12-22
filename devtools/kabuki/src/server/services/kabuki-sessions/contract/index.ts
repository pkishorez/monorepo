import { Context } from 'effect';
import type { Duration, Effect, Stream } from 'effect';
import type { Line, TabClient } from '../../../rpc/contract/index.ts';
import type {
  KabukiSessionNotFound,
  KabukiSessionSummary,
} from '../../../rpc/sessions/contract/index.ts';

export class KabukiSessions extends Context.Service<
  KabukiSessions,
  KabukiSessionsCalls
>()('Devtools/server/KabukiSessions') {}

export interface KabukiSessionsCalls {
  readonly dial: (
    line: Line,
    takeOver: boolean,
  ) => Effect.Effect<'Connected' | 'Taken' | 'Failed'>;
  readonly drop: (line: Line) => Effect.Effect<void>;
  readonly move: (line: Line, url: string) => Effect.Effect<void>;
  readonly waitEnd: (line: Line) => Effect.Effect<'TakenOver' | 'Dropped'>;
  readonly list: Effect.Effect<ReadonlyArray<KabukiSessionSummary>>;
  readonly watch: Stream.Stream<ReadonlyArray<KabukiSessionSummary>>;
  readonly ask: <A, E>(
    name: string,
    call: (client: TabClient) => Effect.Effect<A, E>,
  ) => Effect.Effect<A, E | KabukiSessionNotFound>;
  readonly follow: <A>(
    name: string,
    call: (client: TabClient) => Stream.Stream<A, unknown>,
  ) => Stream.Stream<A, KabukiSessionNotFound>;
  readonly waitGone: (name: string) => Effect.Effect<void>;
  readonly waitFor: (
    name: string,
    timeout: Duration.Input,
  ) => Effect.Effect<KabukiSessionSummary, KabukiSessionNotFound>;
}

export type { Line };
