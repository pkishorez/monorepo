import { childReader } from '../../../../shared/app/index.ts';
import type {
  ChildData,
  ChildReader,
  Handle,
} from '../../../../shared/app/index.ts';
import { partOf } from '../shared/index.ts';
import type { Self } from '../shared/index.ts';

const read = <T>(
  self: Self,
  handles: ReadonlyArray<Handle<unknown>>,
  now: (reader: ChildReader) => T,
): T => {
  const part = partOf(self);
  const reader = part.keepNext('child', childReader);
  const was = now(reader);
  part.watch(reader.follow(handles), () => now(reader) !== was);
  return was;
};

interface ReadChild {
  <A>(self: Self, handle: Handle<A> | undefined): ChildData<A> | undefined;
  <A, S>(
    self: Self,
    handle: Handle<A> | undefined,
    select: (child: ChildData<A>) => S,
  ): S | undefined;
}

/**
 * Reads one fixed Child from its parent's View: its Model, State, Props and
 * data; `undefined` when there is none or once it has stopped, unless its
 * parent stopped too, while its View is still drawn: then as last read.
 *
 * The View is drawn again when they change, or, given a selector, only when
 * what it picks changes. For drawing only: what a parent must act on, it owns.
 */
export const readChild: ReadChild = (
  self: Self,
  handle: Handle<unknown> | undefined,
  select?: (child: never) => unknown,
) =>
  read(self, handle ? [handle] : [], (reader) =>
    reader.one(handle, select),
  ) as never;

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
) => read(self, handles, (reader) => reader.all(handles, select)) as never;
