import { Data } from 'effect';

export class EdgeFailed extends Data.TaggedError('EdgeFailed')<{
  readonly message: string;
}> {}

export const whyOf = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

export const failedWith = (message: string) => (cause: unknown) =>
  new EdgeFailed({ message: `${message}: ${whyOf(cause)}` });
