import type { InstanceOf } from '@kestack/kabuki/types';
import { LONGEST_WAIT } from '../shape.ts';
import type { ConnectShape } from '../shape.ts';

type Connect = Pick<InstanceOf<typeof ConnectShape>, 'model' | 'state'>;

export const restartWaitOf = ({ model, state }: Connect) =>
  Math.min(model.restartAfter * 4 ** (state.tries - 1), LONGEST_WAIT);
