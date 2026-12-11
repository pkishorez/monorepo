import type { InstanceOf } from '@kestack/kabuki/types';
import type { Seen } from '../../../../logic/shared/index.ts';
import type { RowsShape } from './shape.ts';

export const seenOf = ({ data, model }: InstanceOf<typeof RowsShape>): Seen => {
  const result = data.items.status === 'ready' ? data.items.value : null;
  const heard = result !== null && result._tag !== 'Pending';
  return {
    computer: model.computer,
    heard,
    items: heard
      ? (result.value ?? []).map(({ _meta, ...item }) => ({
          ...item,
          pending: _meta === undefined,
        }))
      : [],
    copies: data.copies.value,
  };
};
