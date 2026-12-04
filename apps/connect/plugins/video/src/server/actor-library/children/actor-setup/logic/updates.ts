import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { SetupStep } from '../../../../../contract/index.ts';
import type { CookiesChecked } from '../../../logic/shared/index.ts';
import {
  isReady,
  setupOf,
  type SetupShape,
  withStatus,
} from './shared/index.ts';
import { pendingSteps } from '../../../logic/shared/index.ts';

type Tag = InstanceOf<typeof SetupShape>['state']['_tag'];

const changed = (
  tag: Tag,
  steps: ReadonlyArray<SetupStep>,
  cookies: CookiesChecked,
) => ({
  _tag: 'Changed' as const,
  setup: setupOf(tag, steps),
  cookies,
});

export const init: InitOf<typeof SetupShape> = () => ({
  state: { _tag: 'Checking' },
  model: { steps: pendingSteps, retried: 0, cookies: { n: 0, refused: null } },
});

export const updates: UpdatesOf<typeof SetupShape> = {
  StepChecked: ({ name, status }, { model, state }) => {
    const steps = withStatus(model.steps, name, status);
    return {
      model: { steps },
      emit: changed(state._tag, steps, model.cookies),
    };
  },
  CookiesChecked: ({ status, cookies }, { model, state }) => {
    const steps = withStatus(model.steps, 'cookies', status);
    return {
      model: { steps, cookies },
      emit: changed(state._tag, steps, cookies),
    };
  },
};

export const checkingUpdates: UpdatesOf<typeof SetupShape, 'Checking'> = {
  Checked: (_, { model }) => {
    const tag = isReady(model.steps) ? 'Ready' : 'Blocked';
    return {
      state: { _tag: tag },
      emit: changed(tag, model.steps, model.cookies),
    };
  },
  Retried: ({ n }) => ({ model: { retried: n } }),
};

export const blockedUpdates: UpdatesOf<typeof SetupShape, 'Blocked'> = {
  Retried: ({ n }, { model }) => ({
    state: { _tag: 'Checking' },
    model: { retried: n, steps: pendingSteps },
    emit: changed('Checking', pendingSteps, model.cookies),
  }),
};

export const readyUpdates: UpdatesOf<typeof SetupShape, 'Ready'> = {
  Retried: ({ n }) => ({ model: { retried: n } }),
};
