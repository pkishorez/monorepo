import { took } from '../../../../../shared/index.js';
import type {
  WorkbenchScenarioRun,
  WorkbenchScenarioStep,
} from '../../../../../../../../replica/index.js';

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

export const leftRunning = (run: WorkbenchScenarioRun | null) =>
  run?.status === 'Failed' ? run.copy : null;
