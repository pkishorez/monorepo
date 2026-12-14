import type { ChatStatus } from '@kestack/connect-plugin-contract/shared';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatShape } from './shape.js';

type Data = InstanceOf<typeof ChatShape>;
type State = Data['state'];

export const isOff = ({ model, props }: Pick<Data, 'model' | 'props'>) =>
  model.kept !== null && props.off.includes(model.kept.model.provider);

export const statusOf = (state: State): ChatStatus => {
  switch (state._tag) {
    case 'Idle':
    case 'Gone':
      return 'done';
    case 'Waiting':
      return 'waiting';
    case 'Failed':
      return 'failed';
    default:
      return 'running';
  }
};
