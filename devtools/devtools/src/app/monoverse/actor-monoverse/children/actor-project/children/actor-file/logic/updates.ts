import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';

import { ReadFile } from '../../../../../../replica/index.js';
import { fileArgs } from './selectors.js';
import type { FileShape } from './shared/index.js';

export const init: InitOf<typeof FileShape> = ({ root }) => ({
  model: { root, whole: false },
});

export const updates: UpdatesOf<typeof FileShape> = {
  Retried: (_, data) => {
    const args = fileArgs(data);
    return args === null ? {} : { command: ReadFile.refresh(args) };
  },
  WholeChosen: ({ whole }) => ({ model: { whole } }),
  Stepped: ({ by }) => ({ emit: { _tag: 'Stepped', by } }),
  Left: () => ({ emit: { _tag: 'Left' } }),
};
