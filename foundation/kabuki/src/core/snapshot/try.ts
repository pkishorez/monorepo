import type { ActorDefinition, Tagged } from '../actor/index.ts';
import type { Address } from './instance/address/index.ts';
import { changesOf, instanceAt, pathTo } from './instance/index.ts';
import type { Change, Snapshot } from './instance/index.ts';
import type { From } from './entry.ts';
import { next } from './next.ts';
import type { Played } from './next.ts';

/** One Command an Update asked for, as data: nothing runs it. */
export interface Asked {
  readonly name: string;
  readonly args: unknown;
}

/** What a Message would do to an Instance, if it were Sent now. */
export type Tried<Model = unknown> =
  | { readonly _tag: 'InstanceNotFound' }
  | { readonly _tag: 'Refused'; readonly reason: string }
  | {
      readonly _tag: 'Unhandled';
      readonly state: string;
      readonly handledIn: ReadonlyArray<string>;
    }
  | { readonly _tag: 'NoChange' }
  | {
      readonly _tag: 'Changes';
      readonly snapshot: Snapshot;
      readonly model: Partial<Model>;
      /** What changes at each Address, as `Snapshot.changes` says. */
      readonly changes: ReadonlyArray<Change>;
      readonly commands: ReadonlyArray<Asked>;
      readonly emits: ReadonlyArray<Tagged>;
    };

const OUTSIDE: From = { kind: 'outside' };

export const tryMessage = (
  root: ActorDefinition,
  snapshot: Snapshot,
  to: Address,
  message: Tagged,
  at: number,
): Tried => {
  const found = pathTo(root, snapshot.root, to)?.at(-1);
  if (!found) return { _tag: 'InstanceNotFound' };
  const { instance, definition } = found;

  try {
    definition.check.message(
      message,
      `Message ${JSON.stringify(message._tag)}`,
    );
  } catch (error) {
    return { _tag: 'Refused', reason: reasonOf(error) };
  }

  const state = instance.state._tag;
  const { update } = definition;
  if (!update['*']?.[message._tag] && !update[state]?.[message._tag])
    return {
      _tag: 'Unhandled',
      state,
      handledIn: definition.states.filter((tag) => update[tag]?.[message._tag]),
    };

  let played: Played;
  try {
    played = next(root, snapshot, { to, message, from: OUTSIDE, at });
  } catch (error) {
    return { _tag: 'Refused', reason: reasonOf(error) };
  }

  const { commands, emits } = played;
  if (
    played.snapshot.root === snapshot.root &&
    commands.length === 0 &&
    emits.length === 0
  )
    return { _tag: 'NoChange' };
  const after = instanceAt(played.snapshot.root, to);
  return {
    _tag: 'Changes',
    snapshot: played.snapshot,
    model: changedFields(instance.model, after?.model ?? instance.model),
    changes: changesOf(root, snapshot.root, played.snapshot.root),
    commands: commands.map((command) => {
      const { name, args } = command as Asked;
      return { name, args };
    }),
    emits,
  };
};

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const changedFields = (before: unknown, after: unknown): object => {
  const own = before as Readonly<Record<string, unknown>>;
  const next = after as Readonly<Record<string, unknown>>;
  return Object.fromEntries(
    Object.entries(next).filter(
      ([field, value]) => !Object.is(own[field], value),
    ),
  );
};
