import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  Found,
  Getting,
  Notes,
  Step,
  VideoFacts,
} from '../../../rpc/library/contract/index.ts';
import type { ToolGone } from '../../programs/contract/index.ts';

export class StepFailed extends Data.TaggedError('StepFailed')<{
  readonly why: string;
}> {}

export class Steps extends Context.Service<
  Steps,
  {
    readonly run: (
      step: Step,
      video: VideoFacts,
      progress: Progress,
    ) => Effect.Effect<Partial<Found>, StepFailed | ToolGone>;
    readonly notes: (video: VideoFacts) => Effect.Effect<Notes>;
  }
>()('Library/server/Steps') {}

export type Progress = (
  fraction: number,
  getting?: Getting,
) => Effect.Effect<void>;
