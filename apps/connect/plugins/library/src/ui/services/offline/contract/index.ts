import { Context, Data, type Effect, type Stream } from 'effect';

export class OfflineFailed extends Data.TaggedError('OfflineFailed')<{
  readonly why: string;
}> {}

export class Offline extends Context.Service<
  Offline,
  {
    readonly copies: (computer: string) => Stream.Stream<ReadonlyArray<Copy>>;
    readonly keep: (copy: {
      readonly computer: string;
      readonly key: string;
      readonly title: string;
      readonly url: string;
    }) => Effect.Effect<void, OfflineFailed>;
    readonly remove: (at: At) => Effect.Effect<void>;
    readonly open: (at: At) => Effect.Effect<string, OfflineFailed>;
    readonly read: (at: At) => Effect.Effect<string, OfflineFailed>;
    readonly close: (src: string) => Effect.Effect<void>;
    readonly link: (file: {
      readonly computer: string;
      readonly url: string;
    }) => Effect.Effect<string, OfflineFailed>;
  }
>()('Library/service/Offline') {}

export type At = {
  readonly computer: string;
  readonly key: string;
};

export type Copy = {
  readonly key: string;
  readonly title: string;
  readonly state: 'keeping' | 'kept';
  readonly progress: number;
  readonly size: number | null;
};
