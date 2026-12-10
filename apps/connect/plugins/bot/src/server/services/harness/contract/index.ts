import { Context, Data, type Effect, type Stream } from 'effect';
import type { Entry, Request } from '@kestack/ai-toolkit/agent';
import type { Called, Tool } from '../../upstream/contract/index.ts';

interface Gate {
  readonly tools: Effect.Effect<ReadonlyArray<Tool>>;
  readonly call: (
    name: string,
    args: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<Called>;
}

interface Turn {
  readonly native: string | null;
  readonly prompt: string;
  readonly system: string;
  readonly model: string;
  readonly web: { readonly search: boolean; readonly fetch: boolean };
  readonly gate: Gate;
}

interface HarnessModel {
  readonly id: string;
  readonly name: string;
}

interface HarnessStatus {
  readonly state: 'ready' | 'missing' | 'signedOut' | 'broken';
  readonly version: string | null;
  readonly account: string | null;
  readonly problem: string | null;
  readonly models: ReadonlyArray<HarnessModel>;
}

export class HarnessFailed extends Data.TaggedError('HarnessFailed')<{
  readonly why: string;
}> {}

export class Harness extends Context.Service<
  Harness,
  {
    readonly status: Effect.Effect<HarnessStatus>;
    readonly run: (turn: Turn) => Stream.Stream<Entry, HarnessFailed>;
    readonly respond: (
      native: string,
      request: Request,
      allow: boolean,
      message: string,
    ) => Effect.Effect<void>;
    readonly cancel: (native: string) => Effect.Effect<void>;
  }
>()('Bot/server/Harness') {
  static readonly SERVER = 'apps';
  static readonly PREFIX = 'mcp__apps__';
  static readonly WEB_SEARCH = 'WebSearch';
  static readonly WEB_FETCH = 'WebFetch';
}

export type { Gate, Turn, HarnessModel, HarnessStatus, Entry, Request };
