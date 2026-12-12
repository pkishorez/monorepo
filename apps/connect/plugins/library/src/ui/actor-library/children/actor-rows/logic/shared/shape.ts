import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Offline } from '../../../../../services/offline/contract/index.ts';
import { LibraryReplica, Seen } from '../../../../logic/shared/index.ts';

export const ItemsOn = Replica.read('ItemsOn', {
  uses: [LibraryReplica],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q.from({ item: LibraryReplica.at(computer).items }),
});

export const RowsShape = Actor.define('Rows', {
  description:
    'What one Computer keeps, as this device last heard it, and the videos of it kept on this device; it tells the Library each time they change.',
  requires: [LibraryReplica, Offline],
  input: { computer: Schema.String },
  model: { computer: Schema.String },
  data: {
    items: ItemsOn.result,
    copies: { schema: Seen.fields.copies, initial: [] },
  },
  message: { Changed: Seen.fields },
  emits: { Seen: Seen.fields },
});
