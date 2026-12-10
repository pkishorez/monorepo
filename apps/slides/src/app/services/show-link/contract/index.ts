import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  Watched,
  SlideMeta,
  Showing,
  Signal,
} from '../../../logic/shared/index.ts';

export class ShowLink extends Context.Service<ShowLink, ShowLinkService>()(
  'Slides/service/ShowLink',
) {}

export interface ShowLinkService {
  readonly send: (signal: Signal) => Effect.Effect<void>;
  readonly heard: Stream.Stream<Signal>;
}

export type { Watched, SlideMeta, Showing, Signal };
