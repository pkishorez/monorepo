type Deps = ReadonlyArray<unknown>;

export interface Hooks {
  useCallback<F extends (...args: never) => unknown>(call: F, deps: Deps): F;
  useEffect(effect: () => void | (() => void), deps: Deps): void;
  useLayoutEffect(effect: () => void | (() => void), deps: Deps): void;
  useMemo<T>(make: () => T, deps: Deps): T;
  useRef<T>(initial: T): { current: T };
  useState<S>(
    initial: S | (() => S),
  ): readonly [S, (next: S | ((was: S) => S)) => void];
  useSyncExternalStore<T>(
    subscribe: (listener: () => void) => () => void,
    read: () => T,
    readOnServer: () => T,
  ): T;
}
