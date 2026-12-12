import type { ActorDefinition } from '../actor/index.ts';
import type { Address } from './instance/address/index.ts';
import type { Snapshot } from './instance/index.ts';
import { create } from './invoke.ts';

export const init = (root: ActorDefinition, input?: unknown): Snapshot => ({
  root: create(root, root.name as Address, { input }),
  at: 0,
});

const inits = new WeakMap<
  ActorDefinition,
  { readonly input: unknown; readonly snapshot: Snapshot }
>();

export const initial = (root: ActorDefinition, input: unknown): Snapshot => {
  const found = inits.get(root);
  if (found && Object.is(found.input, input)) return found.snapshot;
  const snapshot = init(root, input);
  inits.set(root, { input, snapshot });
  return snapshot;
};
