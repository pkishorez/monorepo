import { Data } from 'effect';

export class NotLive extends Data.TaggedError('NotLive')<{
  readonly session: string;
}> {}

export class AgentError extends Data.TaggedError('AgentError')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}
