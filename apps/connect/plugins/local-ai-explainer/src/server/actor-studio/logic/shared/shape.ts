import { Actor } from '@kestack/kabuki';
import { Schema } from 'effect';
import { Studio } from '../../../services/studio/contract/index.ts';
import { Edit, CatalogItem } from '../../../../actions.ts';
export const StudioShape = Actor.define('ProductionStudio', {
  description: 'Prepare tools, then run one queued course at a time',
  requires: [Studio],
  model: {},
  state: { Preparing: {}, Waiting: {}, Producing: { id: Schema.String } },
  message: { Prepared: {}, Picked: { id: Schema.String }, Finished: {} },
  operations: {
    edit: {
      args: { edit: Edit },
      result: Schema.NullOr(CatalogItem),
      error: Schema.Never,
    },
  },
});
