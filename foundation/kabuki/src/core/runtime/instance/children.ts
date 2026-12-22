import { heldFor } from '../../actor/index.ts';
import type { AnyHeld, Listed, SlotDefinition } from '../../actor/index.ts';
import {
  createChild,
  heldFrom,
  invokedTwice,
  sameProps,
} from '../../snapshot/index.ts';
import type { Instance } from '../../snapshot/index.ts';
import { Effects } from './effects/index.ts';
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

type SlotPlan = {
  readonly slot: string;
  readonly listed: Listed;
} & (Stays | Moves);

interface Stays {
  readonly stays: true;
  readonly handed: ReadonlyArray<Plan>;
}

interface Moves {
  readonly stays: false;
  readonly many: boolean;
  readonly lasting: boolean;
  readonly items: ReadonlyArray<Item>;
}

type Item =
  | { readonly kept: Live; readonly handed?: Plan | undefined }
  | { readonly made: Instance };

export const plan = (live: Live, next: Own, entered: boolean): Plan => {
  const { definition } = live;
  const held = heldFrom(definition, next, next.kept);
  const removed: Array<Live> = [];
  const slots: Array<SlotPlan> = [];
  const wanted = definition.children[next.state._tag] ?? {};
  for (const [slot, child] of Object.entries(wanted)) {
    const lasting = definition.lasting.includes(slot);
    const current = Object.hasOwn(live.children, slot)
      ? listOf(live.children[slot])
      : [];
    const carried = !entered || lasting;
    const before = carried ? live.listed?.[slot] : undefined;
    const listed = child.lists(held, before);
    const { keys } = listed;
    if (carried && (before?.keys === keys || sameKeys(current, keys))) {
      const handed = child.handsProps
        ? current.flatMap(
            (kid, at) => hand(kid, child, heldFor(held, listed, at)) ?? [],
          )
        : [];
      slots.push({ slot, listed, stays: true, handed });
      continue;
    }
    const left = new Map<string, Live | 'taken'>();
    if (carried) for (const kid of current) left.set(keyIn(kid), kid);
    else removed.push(...current);
    const items = keys.map((key, at): Item => {
      const given = heldFor(held, listed, at);
      const kept = left.get(key);
      if (kept === 'taken') throw invokedTwice(slot, key);
      left.set(key, 'taken');
      if (kept)
        return child.handsProps
          ? { kept, handed: hand(kept, child, given) }
          : { kept };
      const made = createChild(
        definition,
        live.path,
        next.state._tag,
        slot,
        child,
        given,
        key,
      );
      return { made };
    });
    const many = child.kind === 'each';
    slots.push({ slot, listed, stays: false, many, lasting, items });
    for (const kid of left.values()) if (kid !== 'taken') removed.push(kid);
  }
  for (const [slot, gone] of Object.entries(live.children))
    if (!Object.hasOwn(wanted, slot)) removed.push(...listOf(gone));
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

const keyIn = (kid: Live): string => kid.key ?? '';

const sameKeys = (
  kids: ReadonlyArray<Live>,
  keys: ReadonlyArray<string>,
): boolean =>
  kids.length === keys.length &&
  kids.every((kid, index) => keyIn(kid) === keys[index]);

const hand = (
  kid: Live,
  child: SlotDefinition,
  held: AnyHeld,
): Plan | undefined => handed(kid, child.props(held, keyIn(kid)));

const handed = (live: Live, props: unknown): Plan | undefined => {
  if (sameProps(live.props, props)) return undefined;
  live.definition.check.props(props, `the Props of ${live.path}`, live.props);
  const { model, state, kept } = live;
  return plan(live, { model, state, props, kept }, false);
};

export const handProps = (live: Live, props: unknown): void => {
  if (live.stopped) return;
  const written = handed(live, props);
  if (written) commit(written);
};

export const commit = (plan: Plan): void => {
  const { live } = plan;
  let failure: { readonly error: unknown } | undefined;
  const guard = (run: () => void) => {
    try {
      run();
    } catch (error) {
      failure ??= { error };
    }
  };
  for (const gone of plan.removed) guard(() => stop(gone));
  live.write(plan.next, plan.held);
  const effects = live.effects;
  if (effects) {
    if (plan.entered) guard(() => effects.leave());
    guard(() => effects.sync(live.held, plan.own));
    if (plan.entered) guard(() => effects.enter(live.state._tag));
  }
  const children: Record<string, Live | ReadonlyArray<Live>> = {};
  const listed: Record<string, Listed> = {};
  for (const planned of plan.slots) {
    const { slot } = planned;
    listed[slot] = planned.listed;
    if (planned.stays) {
      for (const handed of planned.handed) guard(() => commit(handed));
      const same = Object.hasOwn(live.children, slot)
        ? live.children[slot]
        : undefined;
      if (same) children[slot] = same;
      continue;
    }
    const { many, lasting, items } = planned;
    const lives = items.map((item) => {
      if ('kept' in item) {
        const { kept, handed } = item;
        if (handed) guard(() => commit(handed));
        return kept;
      }
      const made = build(
        live.tree,
        live.definition.children[live.state._tag]![slot]!.definition,
        item.made,
        live,
        slot,
      );
      if (effects)
        guard(() => start(made, lasting ? effects.top : effects.state));
      return made;
    });
    if (many) children[slot] = lives;
    else if (lives[0]) children[slot] = lives[0];
  }
  live.listed = listed;
  live.hold(children);
  live.notify();
  if (failure) throw failure.error;
};

export const start = (live: Live, place: Place): void => {
  const effects = new Effects(live.tree.host!, live.definition, live, place);
  live.effects = effects;
  const { lasting } = live.definition;
  const kids = Object.entries(live.children);
  for (const [slot, held] of kids)
    if (lasting.includes(slot))
      for (const kid of listOf(held)) start(kid, effects.top);
  effects.enter(live.state._tag);
  for (const [slot, held] of kids)
    if (!lasting.includes(slot))
      for (const kid of listOf(held)) start(kid, effects.state);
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
  effects?.end();
  halt(live);
};

export const halt = (live: Live): void => {
  if (live.stopped) return;
  live.stopped = true;
  for (const held of Object.values(live.children))
    for (const kid of listOf(held)) halt(kid);
  live.notify();
};
