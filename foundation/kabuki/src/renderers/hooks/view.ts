import { Reading, childReader } from '../../shared/app/index.ts';
import type {
  ChildData,
  ChildReader,
  Drawing,
  Handle,
  Held,
} from '../../shared/app/index.ts';
import type { Hooks } from './hooks.ts';

export interface UseChild {
  <A>(handle: Handle<A> | undefined): ChildData<A> | undefined;
  <A, S>(
    handle: Handle<A> | undefined,
    select: (child: ChildData<A>) => S,
  ): S | undefined;
}

export interface UseChildren {
  <A>(handles: ReadonlyArray<Handle<A>>): ReadonlyArray<ChildData<A>>;
  <A, S>(
    handles: ReadonlyArray<Handle<A>>,
    select: (child: ChildData<A>) => S,
  ): ReadonlyArray<S>;
}

const never = () => false;
const none = () => () => {};

export const viewHooks = ({
  useDrawing,
  useRef,
  useSyncExternalStore,
}: Pick<Hooks, 'useRef' | 'useSyncExternalStore'> & {
  readonly useDrawing: () => Drawing | undefined;
}) => {
  const useReader = (): ChildReader => {
    const reader = useRef<ChildReader | undefined>(undefined);
    return (reader.current ??= childReader());
  };
  return {
    useChild: ((
      handle: Handle<unknown> | undefined,
      select?: (child: never) => unknown,
    ) => {
      const reader = useReader();
      const read = () => reader.one(handle, select);
      return useSyncExternalStore(
        reader.follow(handle ? [handle] : []),
        read,
        read,
      ) as never;
    }) as UseChild,
    useChildren: ((
      handles: ReadonlyArray<Handle<unknown>>,
      select?: (child: never) => unknown,
    ) => {
      const reader = useReader();
      const read = () => reader.all(handles, select);
      return useSyncExternalStore(reader.follow(handles), read, read) as never;
    }) as UseChildren,
    useLive: (): boolean => {
      const live = useDrawing()?.live ?? true;
      return useSyncExternalStore(none, () => live, never);
    },
    useReading: (instance: Held): Reading => {
      const last = useRef<Reading | undefined>(undefined);
      const read = () =>
        last.current && !last.current.stale
          ? last.current
          : (last.current = new Reading(instance));
      return useSyncExternalStore(instance.subscribe, read, read);
    },
  };
};

type Given = Readonly<Record<string, unknown>>;

export const sameGiven = (a: Given, b: Given): boolean => {
  const keys = Object.keys(b);
  if (keys.length !== Object.keys(a).length) return false;
  return keys.every(
    (key) =>
      Object.is(a[key], b[key]) ||
      (key === 'style' && sameValues(a[key] as Given, b[key] as Given)),
  );
};

const sameValues = (a: Given | undefined, b: Given | undefined) =>
  a !== undefined && b !== undefined && sameGiven(a, b);
