import { Data } from 'effect';

export class NoSession extends Data.TaggedError('NoSession')<{
  readonly session: string;
}> {}

export class NoRequest extends Data.TaggedError('NoRequest')<{
  readonly session: string;
  readonly request: string;
}> {}

export class Unsupported extends Data.TaggedError('Unsupported')<{
  readonly feature: string;
}> {}

export class Failed extends Data.TaggedError('Failed')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export type AgentError = NoSession | NoRequest | Unsupported | Failed;
