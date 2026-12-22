import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { Plan } from './children/actor-instance/index.js';
import type { WorkbenchShape } from './shape.js';

export const open = (
  self: SelfOf<typeof WorkbenchShape>,
  { folder, plan }: { readonly folder: string; readonly plan: Plan },
) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'Opened', folder, plan });
    const { model } = yield* self.get;
    return model.instances.some((one) => one.plan === plan)
      ? ('Opened' as const)
      : ('Held' as const);
  });
