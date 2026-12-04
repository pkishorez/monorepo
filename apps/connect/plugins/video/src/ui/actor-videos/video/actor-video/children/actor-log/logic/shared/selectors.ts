import type { InstanceOf } from '@kestack/kabuki/types';
import type { LogShape } from './shape.ts';

type Data = InstanceOf<typeof LogShape>;

export const linesOf = ({ data }: Data) => {
  const result = data.lines.value;
  return result._tag === 'Pending' ? [] : (result.value ?? []);
};

export const isHeard = ({ data }: Data) => data.lines.value._tag !== 'Pending';
