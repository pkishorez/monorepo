import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Instance } from './children/actor-instance/index.js';
import { open } from './effects.js';
import { WorkbenchShape } from './shape.js';

export const Workbench = WorkbenchShape.build({
  init: () => ({ model: { instances: [] } }),
  operations: {
    open,
    forget: (self, { folder }) =>
      Effect.asVoid(self.send({ _tag: 'Forgotten', folder })),
  },
  on: {
    Opened: ({ folder, plan }, { model }) =>
      model.instances.some((one) => one.folder === folder)
        ? {}
        : { model: { instances: [...model.instances, { folder, plan }] } },
    Forgotten: ({ folder }, { model }) => ({
      model: {
        instances: model.instances.filter((one) => one.folder !== folder),
      },
    }),
  },
  children: {
    instances: Actor.child(Instance, {
      each: ({ model }) => model.instances,
      key: ({ folder }) => folder,
      input: ({ row }) => ({ plan: row.plan }),
    }),
  },
});
