import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Sessions } from '../../../../../services/sessions/contract/index.js';

export const InspectionShape = Actor.define('Inspection', {
  description:
    'One Kabuki Session reached through the DevTools Server, shown in its Inspector',
  requires: [Sessions],
  input: Schema.Struct({ name: Schema.String }),
  model: Schema.Struct({ name: Schema.String }),
});
