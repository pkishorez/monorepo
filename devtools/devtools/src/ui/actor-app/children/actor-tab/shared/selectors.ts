import type { InstanceOf } from '@kestack/kabuki/types';
import type { TabShape } from '../shape.js';

export const statusOf = ({
  data,
  props,
}: Pick<InstanceOf<typeof TabShape>, 'data' | 'props'>):
  | 'finding'
  | 'open'
  | 'closed'
  | 'unreachable' => {
  const read = data.open.value;
  if (read._tag === 'Pending') return 'finding';
  if (read._tag === 'Failure') return 'unreachable';
  return read.value.tabs.some(
    ({ name, leftAt }) => name === props.name && leftAt === null,
  )
    ? 'open'
    : 'closed';
};
