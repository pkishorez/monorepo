import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/connect-plugin/ui';
import { Items } from '../../../../../replica/index.ts';
import { Offline } from '../../../../../services/offline/contract/index.ts';
import { Seen } from '../../../../logic/shared/index.ts';

export const ItemsOn = Replica.query('ItemsOn', {
  requires: { items: Items },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { items }) =>
    (q) =>
      q.from({ item: items.at({ computer }) }),
});

export const RowsShape = Actor.define('Rows', {
  description:
    'What one Computer keeps, as this device last heard it, and the videos of it kept on this device; it tells the Library each time they change.',
  requires: [...Replica.requires(ItemsOn), Offline],
  input: { computer: Schema.String },
  model: { computer: Schema.String },
  data: {
    items: ItemsOn.data,
    copies: { schema: Seen.fields.copies, initial: [] },
  },
  message: { Changed: Seen.fields },
  emits: { Seen: Seen.fields },
});
