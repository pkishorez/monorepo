import { childReader } from '../../../../shared/app/index.ts';
import type { ChildData, Handle, Held } from '../../../../shared/app/index.ts';
import type { Self } from './place.ts';

const changesOf = (handles: ReadonlyArray<Handle<unknown>>) =>
  handles.map((handle) => (handle as unknown as Held).subscribe);

interface ReadChild {
  <A>(self: Self, handle: Handle<A> | undefined): ChildData<A> | undefined;
  <A, S>(
    self: Self,
    handle: Handle<A> | undefined,
    select: (child: ChildData<A>) => S,
  ): S | undefined;
}

/**
 * Reads one fixed Child from its parent's View, or `undefined` if it has none.
 *
 * Draws again when it changes or, given a selector, when what that picks does.
 * For drawing only: what a parent must act on, it owns.
 *
 * @example
 * const clicks = readChild(self, self.children.header, ({ model }) => model.clicks);
 */
export const readChild: ReadChild = (
  self: Self,
  handle: Handle<unknown> | undefined,
  select?: (child: never) => unknown,
) => {
  const reader = childReader();
  return self.place.read(changesOf(handle ? [handle] : []), () =>
    reader.one(handle, select),
  ) as never;
};

interface ReadChildren {
  <A>(
    self: Self,
    handles: ReadonlyArray<Handle<A>>,
  ): ReadonlyArray<ChildData<A>>;
  <A, S>(
    self: Self,
    handles: ReadonlyArray<Handle<A>>,
    select: (child: ChildData<A>) => S,
  ): ReadonlyArray<S>;
}

/**
 * Reads a slot of keyed Children from their parent's View, in the slot's order,
 * leaving out any that stopped, unless their parent stopped too, while its View
 * is still drawn: then as last read.
 *
 * The View is drawn again when one of them changes or the list does, or, given
 * a selector, only when what it picks from one of them changes or the list
 * does.
 */
export const readChildren: ReadChildren = (
  self: Self,
  handles: ReadonlyArray<Handle<unknown>>,
  select?: (child: never) => unknown,
) => {
  const reader = childReader();
  return self.place.read(changesOf(handles), () =>
    reader.all(handles, select),
  ) as never;
};
