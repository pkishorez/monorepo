import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { RowsShape } from './shared/index.ts';

export const init: InitOf<typeof RowsShape> = ({ computer }) => ({
  model: { computer },
});

export const updates: UpdatesOf<typeof RowsShape> = {
  Changed: ({ _tag, ...seen }) => ({ emit: { _tag: 'Seen', ...seen } }),
};
