import type { StatusKind } from '@kestack/connect-plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  SetupState,
  SetupStatus,
  SetupStep,
  SetupStepName,
} from '../../../../../../contract/index.ts';
import { PENDING } from '../../../../logic/shared/index.ts';
import type { SetupShape } from './shape.ts';

export const DONE: SetupStatus = { _tag: 'Done', detail: null };

export const withStatus = (
  steps: ReadonlyArray<SetupStep>,
  name: SetupStepName,
  status: SetupStatus,
) => steps.map((step) => (step.name === name ? { ...step, status } : step));

export const isReady = (steps: ReadonlyArray<SetupStep>) =>
  steps.every(
    ({ name, status }) =>
      name === 'ready' || status._tag === 'Done' || status._tag === 'Warning',
  );

type Tag = InstanceOf<typeof SetupShape>['state']['_tag'];

export const setupOf = (
  tag: Tag,
  steps: ReadonlyArray<SetupStep>,
): SetupState => ({
  ready: tag === 'Ready',
  running: tag === 'Checking',
  steps: withStatus(steps, 'ready', tag === 'Ready' ? DONE : PENDING),
});

export const READY_LINE = 'Ready to make videos';

export interface SetupLine {
  readonly text: string;
  readonly kind: StatusKind;
}

export const lineOf = (state: SetupState): SetupLine | null => {
  const fetching = state.steps.find(({ status }) => status._tag === 'Running');
  if (fetching !== undefined && fetching.status._tag === 'Running') {
    const { percent } = fetching.status;
    const shown = percent === null ? '' : ` ${Math.floor(percent / 10) * 10}%`;
    return {
      text: `Downloading ${fetching.title.toLowerCase()}${shown}`,
      kind: 'success',
    };
  }
  if (state.running) return null;
  if (state.ready) return { text: READY_LINE, kind: 'success' };
  const blocked = state.steps.find(({ status }) => status._tag === 'Blocked');
  return blocked === undefined || blocked.status._tag !== 'Blocked'
    ? null
    : {
        text: `Videos wait for Setup: ${blocked.status.message}`,
        kind: 'warning',
      };
};
