import { use, useRef, useSyncExternalStore } from 'react';
import { AppContext } from './view.tsx';
import type { Address } from '../../../core/snapshot/index.ts';
import type { Drawable, DrawnApp, Handle, ViewProps } from './view.tsx';

/**
 * What a parent View can read of one Child: what the Child's own View draws
 * from, but not its Children and nothing to Send with. Reading never changes
 * the app, and it reaches one level down only.
 */
export type ChildData<A> =
  ViewProps<A> extends infer P
    ? P extends unknown
      ? Omit<P, 'children' | 'send' | 'root'>
      : never
    : never;

type Read = Omit<Drawable, 'children' | 'send'>;

// One read-only copy per drawn Instance, so it stays the same object while
// the Instance does.
const reads = new WeakMap<Drawable, Read>();

const readOf = (drawn: Drawable | undefined): Read | undefined => {
  if (!drawn) return undefined;
  let read = reads.get(drawn);
  if (!read) {
    const { _tag, address, model, state, props, data } = drawn;
    reads.set(
      drawn,
      (read = { _tag, address, model, state, props, data } as Read),
    );
  }
  return read;
};

const useDrawn = (hook: string): DrawnApp => {
  const drawn = use(AppContext);
  if (!drawn)
    throw new Error(`[@kestack/kabuki] ${hook} is used outside its app`);
  return drawn;
};

/**
 * Whether the parent of the Child at this Address has stopped. A parent
 * whose View is still drawn, as it leaves the page, keeps what it last read
 * of its Children, as it keeps its own last data. A Handle at no Address,
 * as an app hands for a Child absent, has no parent: a key's `/` is written
 * `%2F`, so the last `/` is where the parent's Address ends.
 */
const parentGone = (
  read: (address: Address<any>) => Drawable | undefined,
  child: Address<any>,
) => {
  const at = child.lastIndexOf('/');
  return at > 0 && read(child.slice(0, at) as Address) === undefined;
};

/**
 * What a selector picked from each Child, kept per Child read, so a Child
 * that did not change is not picked from again. A new selector, as an inline
 * one is on every render, starts over.
 */
const usePicked = (select: ((child: never) => unknown) | undefined) => {
  const memo = useRef<{
    select: typeof select;
    picked: WeakMap<Read, unknown>;
  }>(undefined);
  if (!memo.current || memo.current.select !== select)
    memo.current = { select, picked: new WeakMap() };
  const { picked } = memo.current;
  return (read: Read): unknown => {
    if (!select) return read;
    if (!picked.has(read)) picked.set(read, select(read as never));
    return picked.get(read);
  };
};

/**
 * Subscribes at every Child read, with a function that stays the same while
 * they are the same Children, so a list made anew on each render is not
 * subscribed again.
 */
const useSubscribeAt = (
  drawn: DrawnApp,
  handles: ReadonlyArray<Handle<unknown>>,
) => {
  const memo = useRef<{
    drawn: DrawnApp;
    handles: ReadonlyArray<Handle<unknown>>;
    subscribe: DrawnApp['subscribe'];
  }>(undefined);
  const was = memo.current;
  if (
    was?.drawn === drawn &&
    was.handles.length === handles.length &&
    handles.every((handle, at) => handle.address === was.handles[at]!.address)
  )
    return was.subscribe;
  const subscribe: DrawnApp['subscribe'] = (listener) => {
    const leave = handles.map((handle) =>
      drawn.subscribeAt(handle.address)(listener),
    );
    return () => {
      for (const one of leave) one();
    };
  };
  memo.current = { drawn, handles, subscribe };
  return subscribe;
};

interface UseChild {
  <A>(handle: Handle<A>): ChildData<A> | undefined;
  <A, S>(handle: Handle<A>, select: (child: ChildData<A>) => S): S | undefined;
}

/**
 * Reads one fixed Child from its parent's View: its Model, State, Props and data,
 * at the Step drawn; `undefined` once the Child has stopped, unless its
 * parent stopped too, while its View is still drawn: then as last read. The
 * component re-renders when they change, or, given a selector, only when what it picks
 * changes. For drawing only: what a parent must act on, it owns.
 */
export const useChild: UseChild = (
  handle: Handle<unknown>,
  select?: (child: never) => unknown,
) => {
  const drawn = useDrawn('useChild');
  const pick = usePicked(select);
  const last = useRef<unknown>(undefined);
  const from =
    (read: (address: Address<any>) => Drawable | undefined) => () => {
      const child = readOf(read(handle.address));
      if (child === undefined && parentGone(read, handle.address))
        return last.current;
      const next = child && pick(child);
      return Object.is(next, last.current)
        ? last.current
        : (last.current = next);
    };
  return useSyncExternalStore(
    drawn.subscribeAt(handle.address),
    from(drawn.instance),
    from(drawn.served),
  ) as never;
};

interface UseChildren {
  <A>(handles: ReadonlyArray<Handle<A>>): ReadonlyArray<ChildData<A>>;
  <A, S>(
    handles: ReadonlyArray<Handle<A>>,
    select: (child: ChildData<A>) => S,
  ): ReadonlyArray<S>;
}

/**
 * Reads a slot of keyed Children from their parent's View, in the slot's
 * order, leaving out any that stopped, unless their parent stopped too,
 * while its View is still drawn: then as last read. The component re-renders when one of
 * them changes or the list does, or, given a selector, only when what it
 * picks from one of them changes or the list does.
 */
export const useChildren: UseChildren = (
  handles: ReadonlyArray<Handle<unknown>>,
  select?: (child: never) => unknown,
) => {
  const drawn = useDrawn('useChildren');
  const pick = usePicked(select);
  const last = useRef<ReadonlyArray<unknown>>([]);
  const from =
    (read: (address: Address<any>) => Drawable | undefined) => () => {
      const was = last.current;
      let missing = false;
      const next = handles.flatMap((handle) => {
        const child = readOf(read(handle.address));
        if (!child) missing = true;
        return child ? [pick(child)] : [];
      });
      if (missing && parentGone(read, handles[0]!.address)) return was;
      if (
        next.length === was.length &&
        next.every((value, index) => Object.is(value, was[index]))
      )
        return was;
      return (last.current = next);
    };
  return useSyncExternalStore(
    useSubscribeAt(drawn, handles),
    from(drawn.instance),
    from(drawn.served),
  ) as never;
};
