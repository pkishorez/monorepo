import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Plan } from './children/actor-instance/index.js';

export const WorkbenchShape = Actor.define('Workbench', {
  description:
    'Every Instance started since DevTools did, each by its folder, until it is deleted',
  model: {
    instances: Schema.Array(
      Schema.Struct({ folder: Schema.String, plan: Plan }),
    ),
  },
  message: {
    Opened: { folder: Schema.String, plan: Plan },
    Forgotten: {
      folder: Schema.String.annotate({ examples: ['/shop/api', '/shop/web'] }),
    },
  },
  operations: {
    open: {
      args: { folder: Schema.String, plan: Plan },
      result: Schema.Literals(['Opened', 'Held']),
    },
    forget: { args: { folder: Schema.String }, result: Schema.Void },
  },
});
