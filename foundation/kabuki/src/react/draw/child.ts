import { useRef, useSyncExternalStore } from 'react';
import { drawnOf } from './view.tsx';
import type { Drawable, Handle, Held, ViewProps } from './view.tsx';

/**
 * What a parent View can read of one Child: what the Child's own View draws
 * from, but not its Children and nothing to Send with.
 *
 * Reading never changes the app, and it reaches one level down only.
 */
export type ChildData<A> =
  ViewProps<A> extends infer P
    ? P extends unknown
      ? Omit<P, 'children' | 'send' | 'root'>
      : never
    : never;

type Read = Omit<Drawable, 'children' | 'send'>;

const reads = new WeakMap<Drawable, Read>();

const readOf = (drawn: Drawable): Read => {
  let read = reads.get(drawn);
  if (!read) {
    const { _tag, path, model, state, props, data } = drawn;
    reads.set(
      drawn,
      (read = { _tag, path, model, state, props, data } as Read),
    );
  }
  return read;
};

const childOf = (handle: Handle<unknown>): Read | undefined => {
  const held = handle as unknown as Held;
  if (held.stopped && !held.parent?.stopped) return undefined;
  return readOf(drawnOf(held));
};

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

type Subscribe = (listener: () => void) => () => void;

const none: Subscribe = () => () => {};

const useSubscribe = (handles: ReadonlyArray<Handle<unknown>>): Subscribe => {
  const memo = useRef<{
    handles: ReadonlyArray<Handle<unknown>>;
    subscribe: Subscribe;
  }>(undefined);
  const was = memo.current;
  if (
    was &&
    was.handles.length === handles.length &&
    handles.every((handle, at) => handle === was.handles[at])
  )
    return was.subscribe;
  const subscribe: Subscribe = (listener) => {
    const leave = handles.map((handle) =>
      (handle as unknown as Held).subscribe(listener),
    );
    return () => {
      for (const one of leave) one();
    };
  };
  memo.current = { handles, subscribe };
  return subscribe;
};

interface UseChild {
  <A>(handle: Handle<A> | undefined): ChildData<A> | undefined;
  <A, S>(
    handle: Handle<A> | undefined,
    select: (child: ChildData<A>) => S,
  ): S | undefined;
}

/**
 * Reads one fixed Child from its parent's View: its Model, State, Props and
 * data; `undefined` when there is none or once it has stopped, unless its
 * parent stopped too, while its View is still drawn: then as last read.
 *
 * The component re-renders when they change, or, given a selector, only when
 * what it picks changes. For drawing only: what a parent must act on, it owns.
 */
export const useChild: UseChild = (
  handle: Handle<unknown> | undefined,
  select?: (child: never) => unknown,
) => {
  const pick = usePicked(select);
  const last = useRef<unknown>(undefined);
  const read = () => {
    const child = handle && childOf(handle);
    const next = child && pick(child);
    return Object.is(next, last.current) ? last.current : (last.current = next);
  };
  return useSyncExternalStore(
    handle ? (handle as unknown as Held).subscribe : none,
    read,
    read,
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
 * Reads a slot of keyed Children from their parent's View, in the slot's order,
 * leaving out any that stopped, unless their parent stopped too, while its View
 * is still drawn: then as last read.
 *
 * The component re-renders when one of them changes or the list does, or, given
 * a selector, only when what it picks from one of them changes or the list
 * does.
 */
export const useChildren: UseChildren = (
  handles: ReadonlyArray<Handle<unknown>>,
  select?: (child: never) => unknown,
) => {
  const pick = usePicked(select);
  const last = useRef<ReadonlyArray<unknown>>([]);
  const read = () => {
    const was = last.current;
    const next = handles.flatMap((handle) => {
      const child = childOf(handle);
      return child ? [pick(child)] : [];
    });
    if (
      next.length === was.length &&
      next.every((value, index) => Object.is(value, was[index]))
    )
      return was;
    return (last.current = next);
  };
  return useSyncExternalStore(useSubscribe(handles), read, read) as never;
};
