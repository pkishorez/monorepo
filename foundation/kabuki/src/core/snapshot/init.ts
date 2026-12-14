import type { ActorDefinition } from '../actor/index.ts';
import { create } from './instance/index.ts';
import type { Path, Snapshot } from './instance/index.ts';

const inits = new WeakMap<
  ActorDefinition,
  { readonly input: unknown; readonly snapshot: Snapshot }
>();

export const initial = (root: ActorDefinition, input: unknown): Snapshot => {
  const found = inits.get(root);
  if (found && Object.is(found.input, input)) return found.snapshot;
  const snapshot: Snapshot = {
    root: create(root, root.name as Path, { input }),
    at: 0,
  };
  inits.set(root, { input, snapshot });
  return snapshot;
};
