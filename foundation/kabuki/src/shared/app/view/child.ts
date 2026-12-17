import { drawnOf } from './instance.ts';
import type { Drawable, Handle, Held, ViewProps } from './instance.ts';

/**
 * What a parent View can read of one Child: what the Child's own View draws
 * from, but not its Children and nothing to Send with.
 *
 * Reading never changes the app, and it reaches one level down only.
 */
export type ChildData<A> =
  ViewProps<A> extends infer P
    ? P extends unknown
      ? Omit<P, 'children' | 'send'>
      : never
    : never;

type Read = Omit<Drawable, 'children' | 'send'>;

type Select = ((child: never) => unknown) | undefined;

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

export interface ChildReader {
  one(handle: Handle<unknown> | undefined, select?: Select): unknown;
  all(
    handles: ReadonlyArray<Handle<unknown>>,
    select?: Select,
  ): ReadonlyArray<unknown>;
  follow(
    handles: ReadonlyArray<Handle<unknown>>,
  ): (listener: () => void) => () => void;
}

const sameItems = (a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>) =>
  a.length === b.length && a.every((value, at) => Object.is(value, b[at]));

const followAll =
  (handles: ReadonlyArray<Handle<unknown>>) => (listener: () => void) => {
    const leave = handles.map((handle) =>
      (handle as unknown as Held).subscribe(listener),
    );
    return () => {
      for (const one of leave) one();
    };
  };

export const childReader = (): ChildReader => {
  let selected: Select;
  let picked = new WeakMap<Read, unknown>();
  const pick = (read: Read, select: Select): unknown => {
    if (!select) return read;
    if (select !== selected) {
      selected = select;
      picked = new WeakMap();
    }
    if (!picked.has(read)) picked.set(read, select(read as never));
    return picked.get(read);
  };

  let last: unknown;
  let lastAll: ReadonlyArray<unknown> = [];
  let followed: ReadonlyArray<Handle<unknown>> = [];
  let follow = followAll(followed);
  return {
    one: (handle, select) => {
      const child = handle && childOf(handle);
      const next = child && pick(child, select);
      return Object.is(next, last) ? last : (last = next);
    },
    all: (handles, select) => {
      const next: Array<unknown> = [];
      for (const handle of handles) {
        const child = childOf(handle);
        if (child) next.push(pick(child, select));
      }
      return sameItems(next, lastAll) ? lastAll : (lastAll = next);
    },
    follow: (handles) => {
      if (!sameItems(handles, followed)) {
        followed = handles;
        follow = followAll(handles);
      }
      return follow;
    },
  };
};
