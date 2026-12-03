import type { Effect } from 'effect';
import type { Step } from '../../../../../plugin.ts';
import type { EdgeFailed } from '../../../programs/contract/index.ts';
import type { Edges } from '../../contract/index.ts';
import { cleanUp } from './clean-up.ts';
import type { Job, StepFailed } from './job.ts';
import { render, summary, transcripts } from './output.ts';
import { audio, download, info, transcribe } from './source.ts';

export type Lane = 'network' | 'heavy' | 'free';

export interface StepRun {
  readonly lane: Lane;
  readonly run: (
    job: Job,
  ) => Effect.Effect<void, StepFailed | EdgeFailed, Edges>;
}

export const STEP_RUNS: Record<Step, StepRun> = {
  info: { lane: 'network', run: info },
  download: { lane: 'network', run: download },
  audio: { lane: 'heavy', run: audio },
  transcribe: { lane: 'heavy', run: transcribe },
  'clean-up': { lane: 'network', run: cleanUp },
  render: { lane: 'heavy', run: render },
  transcripts: { lane: 'free', run: transcripts },
  summary: { lane: 'network', run: summary },
};
