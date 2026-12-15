import { Effect, Equal } from 'effect';
import type { AnyHeld } from '../../actor/index.ts';
import { heldFrom } from '../../snapshot/index.ts';
import { createChild, keysOf } from '../../snapshot/index.ts';
import type { Instance } from '../../snapshot/index.ts';
import { begin, end, enter, leave } from './effects/index.ts';
import type { Place } from './effects/index.ts';
import { build, listOf } from './instance.ts';
import type { Live, Own } from './instance.ts';

export interface Plan {
  readonly live: Live;
  readonly next: Own;
  readonly held: AnyHeld;
  readonly entered: boolean;
  readonly own: boolean;
  readonly slots: ReadonlyArray<SlotPlan>;
  readonly removed: ReadonlyArray<Live>;
}

interface SlotPlan {
  readonly slot: string;
  readonly many: boolean;
  readonly lasting: boolean;
  readonly keys: ReadonlyArray<string>;
  readonly items: ReadonlyArray<Item> | 'same';
}

type Item =
  | { readonly kept: Live }
  | { readonly plan: Plan }
  | { readonly made: Instance };

export const plan = (live: Live, next: Own, entered: boolean): Plan => {
  const { definition } = live;
  const held = heldFrom(definition, next, next.kept);
  const used = new Set<Live>();
  const removed: Array<Live> = [];
  const slots: Array<SlotPlan> = [];
  for (const [slot, child] of Object.entries(
    definition.children[next.state._tag] ?? {},
  )) {
    const lasting = definition.lasting.includes(slot);
    const many = child.kind === 'each';
    const carried = !entered || lasting;
    const current = Object.hasOwn(live.children, slot)
      ? live.children[slot]
      : undefined;
    const keys = child.keys(held);
    if (carried && !child.handsProps && live.keys?.[slot] === keys) {
      slots.push({ slot, many, lasting, keys, items: 'same' });
      continue;
    }
    const byKey = new Map<string, Live>(
      carried ? listOf(current).map((kid) => [kid.key ?? '', kid]) : [],
    );
    const items = keysOf(slot, keys).map((key): Item => {
      const kept = byKey.get(key);
      if (!kept)
        return {
          made: createChild(
            definition,
            live.path,
            next.state._tag,
            slot,
            child,
            held,
            key,
          ),
        };
      used.add(kept);
      const props = child.props(held, key);
      if (Equal.equals(kept.props, props)) return { kept };
      child.definition.check.props(
        props,
        `the Props of ${kept.path}`,
        kept.props,
      );
      return {
        plan: plan(
          kept,
          {
            model: kept.model,
            state: kept.state,
            props,
            kept: kept.kept,
          },
          false,
        ),
      };
    });
    slots.push({ slot, many, lasting, keys, items });
    for (const kid of listOf(current)) if (!used.has(kid)) removed.push(kid);
  }
  for (const [slot, gone] of Object.entries(live.children))
    if (!slots.some((planned) => planned.slot === slot))
      removed.push(...listOf(gone));
  return {
    live,
    next,
    held,
    entered,
    own:
      next.model !== live.model ||
      next.state !== live.state ||
      next.props !== live.props,
    slots,
    removed,
  };
};

export const commit = (plan: Plan): void => {
  const { live } = plan;
  const { host } = live.tree;
  let failure: { readonly error: unknown } | undefined;
  const guard = (run: () => void) => {
    try {
      run();
    } catch (error) {
      failure ??= { error };
    }
  };
  for (const gone of plan.removed) guard(() => stop(gone));
  live.write(plan.next);
  const effects = live.effects;
  if (effects) {
    if (plan.entered) guard(() => leave(effects));
    guard(() => effects.sync(live.held, plan.own));
    if (plan.entered)
      guard(() => enter(host!, live.definition, effects, live.state._tag));
  }
  const children: Record<string, Live | ReadonlyArray<Live>> = {};
  const keys: Record<string, ReadonlyArray<string>> = {};
  for (const { slot, many, lasting, keys: used, items } of plan.slots) {
    keys[slot] = used;
    if (items === 'same') {
      const same = Object.hasOwn(live.children, slot)
        ? live.children[slot]
        : undefined;
      if (same) children[slot] = same;
      continue;
    }
    const lives = items.map((item) => {
      if ('kept' in item) return item.kept;
      if ('plan' in item) {
        guard(() => commit(item.plan));
        return item.plan.live;
      }
      const made = build(
        live.tree,
        live.definition.children[live.state._tag]![slot]!.definition,
        item.made,
        live,
        slot,
      );
      if (effects)
        guard(() => start(made, lasting ? effects.top : effects.state!));
      return made;
    });
    if (many) children[slot] = lives;
    else if (lives[0]) children[slot] = lives[0];
  }
  live.keys = keys;
  live.hold(children);
  live.notify();
  if (failure) throw failure.error;
};

export const start = (live: Live, place: Place): void => {
  const host = live.tree.host!;
  const effects = begin(host, live.definition, live, place);
  live.effects = effects;
  const { lasting } = live.definition;
  const kids = Object.entries(live.children);
  for (const [slot, held] of kids)
    if (lasting.includes(slot))
      for (const kid of listOf(held)) start(kid, effects.top);
  const state = enter(host, live.definition, effects, live.state._tag);
  for (const [slot, held] of kids)
    if (!lasting.includes(slot))
      for (const kid of listOf(held)) start(kid, state);
};

export const drop = (live: Live): void => {
  live.effects?.cancel();
  live.effects = undefined;
  for (const held of Object.values(live.children))
    for (const kid of listOf(held)) drop(kid);
};

export const stop = (live: Live): void => {
  const effects = live.effects;
  drop(live);
  if (effects) Effect.runFork(end(effects));
  halt(live);
};

export const halt = (live: Live): void => {
  if (live.stopped) return;
  live.stopped = true;
  for (const held of Object.values(live.children))
    for (const kid of listOf(held)) halt(kid);
  live.notify();
};
