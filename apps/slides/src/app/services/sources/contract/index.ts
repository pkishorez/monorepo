import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  SourceInfo,
  Focus,
  Permission,
} from '../../../logic/shared/index.ts';

export class Sources extends Context.Service<Sources, SourcesService>()(
  'Slides/service/Sources',
) {}

export interface SourcesService {
  readonly list: Effect.Effect<ReadonlyArray<SourceInfo>>;
  readonly permission: Effect.Effect<Permission>;
  readonly openSettings: Effect.Effect<void>;
  readonly focus: Stream.Stream<Focus>;
}

export type { SourceInfo, Focus, Permission };
