import type { InstanceOf } from '@kestack/kabuki/types';
import type { TabShape } from '../shape.js';

type Seen = Pick<InstanceOf<typeof TabShape>, 'data' | 'props'>;

export const statusOf = ({
  data,
  props,
}: Seen): 'connecting' | 'open' | 'closed' | 'unreachable' => {
  const read = data.open.value;
  if (read._tag === 'Pending') return 'connecting';
  if (read._tag === 'Failure') return 'unreachable';
  const mine = read.value.tabs.filter(({ name }) => name === props.name);
  if (mine.length === 0) return 'connecting';
  return mine.some(({ leftAt }) => leftAt === null) ? 'open' : 'closed';
};

export const urlOf = ({ data, props }: Seen): string | null => {
  const read = data.open.value;
  if (read._tag !== 'Success') return null;
  return (
    read.value.tabs.find(
      ({ name, leftAt }) => name === props.name && leftAt === null,
    )?.url ?? null
  );
};
