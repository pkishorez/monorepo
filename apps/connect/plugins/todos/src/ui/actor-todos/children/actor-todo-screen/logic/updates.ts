import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { keyOf } from '../../../logic/shared/index.ts';
import { add, remember } from './commands.ts';
import { canAdd, shownOf, type TodoScreenShape } from './shared/index.ts';

export const init: InitOf<typeof TodoScreenShape> = () => ({
  model: {
    chosen: null,
    picking: false,
    draft: '',
    adding: null,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof TodoScreenShape> = {
  PickerOpened: () => ({ model: { picking: true } }),
  PickerClosed: () => ({ model: { picking: false } }),
  Picked: ({ instance }, { props }) =>
    props.instances.some((each) => keyOf(each) === instance)
      ? {
          model: { chosen: instance, picking: false, problem: null },
          command: remember({ instance }),
        }
      : {},
  Remembered: () => ({}),
  Drafted: ({ title }) => ({ model: { draft: title, problem: null } }),
  AddAsked: (_, data) => {
    const shown = shownOf(data);
    if (shown === null || !canAdd(data)) return {};
    const title = data.model.draft.trim();
    return {
      model: { adding: title, problem: null },
      command: add({ key: keyOf(shown), title }),
    };
  },
  AddEnded: ({ title, failed }, { model }) =>
    failed === null
      ? {
          model: {
            adding: null,
            draft: model.draft.trim() === title ? '' : model.draft,
          },
        }
      : { model: { adding: null, problem: failed } },
  UpAsked: () => ({ emit: { _tag: 'Upped' } }),
  StatusAsked: (_, data) => {
    const shown = shownOf(data);
    return shown === null
      ? {}
      : {
          emit: {
            _tag: 'StatusOpened',
            computer: shown.computer,
            instance: shown.name,
          },
        };
  },
};
