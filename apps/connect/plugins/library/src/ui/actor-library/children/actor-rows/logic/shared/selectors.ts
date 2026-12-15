import { Replica } from '@kestack/connect-plugin/ui';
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
      ? (result.value ?? []).map((item) => ({
          ...Replica.value(item),
          pending:
            item.$sync.status === 'pending' && item.$sync.op === 'insert',
        }))
      : [],
    copies: data.copies.value,
  };
};
