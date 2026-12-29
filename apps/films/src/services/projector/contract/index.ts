import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';

export class ProjectorBroken extends Data.TaggedError('ProjectorBroken')<{
  readonly message: string;
}> {}

export class Projector extends Context.Service<
  Projector,
  {
    readonly canPlay: (film: string) => Effect.Effect<boolean>;
    readonly show: (
      film: string,
      into: HTMLElement,
    ) => Stream.Stream<Playing, ProjectorBroken>;
    readonly play: Effect.Effect<void, ProjectorBroken>;
    readonly pause: Effect.Effect<void>;
    readonly seek: (t: number) => Effect.Effect<void>;
  }
>()('App/service/Projector') {}

export interface Playing {
  readonly t: number;
  readonly playing: boolean;
}
