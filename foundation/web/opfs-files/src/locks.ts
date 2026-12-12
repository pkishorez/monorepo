const localLocks = new Map<string, Promise<unknown>>();

type LocksHolder = {
  readonly locks?: {
    request: <A>(name: string, run: () => Promise<A>) => Promise<A>;
  };
};

export const holdLock = <A>(
  name: string,
  run: () => Promise<A>,
): Promise<A> => {
  const locks = (globalThis.navigator as LocksHolder | undefined)?.locks;
  if (locks !== undefined) return locks.request(name, run);
  const previous = localLocks.get(name) ?? Promise.resolve();
  const next = previous.then(run, run);
  localLocks.set(
    name,
    next.catch(() => undefined),
  );
  return next;
};
