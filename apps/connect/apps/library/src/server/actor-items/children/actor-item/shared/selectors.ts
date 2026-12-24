import { Equal } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Status,
  VideoRow,
} from '../../../../rpc/library/contract/index.ts';
import type { ItemShape } from '../shape.ts';

type Item = Pick<InstanceOf<typeof ItemShape>, 'model' | 'state'>;

const itemStatus = (state: Item['state']): Status => {
  switch (state._tag) {
    case 'Stopping':
      return state.next === 'Remove'
        ? { _tag: 'Deleting' }
        : { _tag: 'Waiting', step: state.step };
    case 'Removing':
      return { _tag: 'Deleting' };
    default:
      return state;
  }
};

export const itemRow = ({ model, state }: Item): VideoRow => ({
  ...model.facts,
  status: itemStatus(state),
});

export const isKept = (item: Item) =>
  Equal.equals(itemRow(item), item.model.kept);
