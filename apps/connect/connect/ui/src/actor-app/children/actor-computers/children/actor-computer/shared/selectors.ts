import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputerShape } from '../shape.ts';

type Hello = InstanceOf<typeof ComputerShape>['data']['hello']['value'];

interface Seen {
  readonly data?: { readonly hello?: { readonly value: Hello } };
}

export const greeting = ({ data }: Seen) => {
  const read = data?.hello?.value;
  if (read === undefined || read._tag === 'Pending') return null;
  if (read._tag === 'Success') return read.value.said;
  return read.value === null
    ? `Can’t reach it: ${read.error.message}`
    : read.value.said;
};
