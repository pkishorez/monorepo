import type { InstanceOf } from '@kestack/kabuki/types';
import type { KeptFile } from '../../../../../shared/index.js';
import type { CopyShape } from './shape.js';

type Seen = Pick<InstanceOf<typeof CopyShape>, 'model' | 'state'>;

export const shownOf = ({ model: { key }, state }: Seen): KeptFile | null => {
  switch (state._tag) {
    case 'Keeping':
      return {
        _tag: 'Keeping',
        key,
        title: state.record.title,
        progress: state.progress,
      };
    case 'Kept':
      return { _tag: 'Kept', key, title: state.title, size: state.size };
    case 'Failed':
      return { _tag: 'Failed', key, title: state.title, why: state.why };
    default:
      return null;
  }
};
