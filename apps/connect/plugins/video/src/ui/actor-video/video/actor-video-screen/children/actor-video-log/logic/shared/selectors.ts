import type { InstanceOf } from '@kestack/kabuki/types';
import type { VideoLogShape } from './shape.ts';

type Data = InstanceOf<typeof VideoLogShape>;

export const linesOf = ({ data }: Data) => {
  const result = data.lines.value;
  return result._tag === 'Pending' ? [] : (result.value ?? []);
};

export const isHeard = ({ data }: Data) => data.lines.value._tag !== 'Pending';
