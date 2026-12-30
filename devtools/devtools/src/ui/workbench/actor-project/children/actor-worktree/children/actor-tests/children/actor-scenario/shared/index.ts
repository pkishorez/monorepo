import { took } from '../../../../../shared/index.js';
import type { WorkbenchScenarioStep } from '../../../../../../../../replica/index.js';

export const STEP_TONE = {
  Playing: 'busy',
  Passed: 'ready',
  Failed: 'failed',
  Stopped: 'idle',
} as const satisfies Record<WorkbenchScenarioStep['status'], string>;

export const stepText = ({
  status,
  ...times
}: Pick<WorkbenchScenarioStep, 'status' | 'startedAt' | 'endedAt'>) =>
  status === 'Passed'
    ? took(times)
    : status === 'Playing'
      ? 'Playing…'
      : status;
