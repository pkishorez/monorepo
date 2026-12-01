export const KEPT = 10;

export const AHEAD = 10;

export interface Pools<P> {
  readonly opened: ReadonlyMap<string, P>;
  readonly ahead: ReadonlyMap<string, P>;
}

export const emptyPools = <P>(): Pools<P> => ({
  opened: new Map(),
  ahead: new Map(),
});

export const pageIn = <P>(pools: Pools<P>, id: string): P | null =>
  pools.opened.get(id) ?? pools.ahead.get(id) ?? null;

const newest = <P>(
  pool: ReadonlyMap<string, P>,
  id: string,
  page: P,
  size: number,
) => {
  const next = new Map(pool);
  next.delete(id);
  next.set(id, page);
  for (const old of next.keys()) {
    if (next.size <= size) break;
    next.delete(old);
  }
  return next;
};

export const opened = <P>(pools: Pools<P>, id: string, page: P): Pools<P> => {
  const ahead = new Map(pools.ahead);
  ahead.delete(id);
  return { opened: newest(pools.opened, id, page, KEPT), ahead };
};

export const fetched = <P>(pools: Pools<P>, id: string, page: P): Pools<P> =>
  pools.opened.has(id)
    ? { ...pools, opened: new Map(pools.opened).set(id, page) }
    : { ...pools, ahead: newest(pools.ahead, id, page, AHEAD) };
