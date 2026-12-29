import { Effect, Layer, Stream } from 'effect';
import { expect } from 'vitest';
import { Broadcaster, Ulid, type Entity } from '../../../../core/index.js';
import type { StdTableService } from '../../shared/table-contract/index.js';
import type { conformanceTable } from './table.js';

export interface PortableConformanceAdapter {
  readonly name: string;
  readonly makeLayer: () => Layer.Layer<
    StdTableService<typeof conformanceTable.meta.logicalName>,
    unknown
  >;
}

type TableEffect<A, E> = Effect.Effect<
  A,
  E,
  StdTableService<typeof conformanceTable.meta.logicalName>
>;

export const makeHarness = (adapter: PortableConformanceAdapter) => {
  let ulidSequence = 0;
  const deterministicUlid = () => String(++ulidSequence).padStart(26, '0');
  const run = <A, E>(effect: TableEffect<A, E>) =>
    Effect.runPromise(
      effect.pipe(
        Effect.provide(adapter.makeLayer()),
        Effect.provideService(Ulid, deterministicUlid),
      ),
    );
  const recording = () => {
    const broadcasts: Entity<object>[] = [];
    const layer = Layer.merge(
      adapter.makeLayer(),
      Layer.succeed(Broadcaster, {
        broadcast: (entities) => broadcasts.push(...entities),
        changes: Stream.empty,
      }),
    );
    return {
      broadcasts,
      run: <A, E>(effect: TableEffect<A, E>) =>
        Effect.runPromise(
          effect.pipe(
            Effect.provide(layer),
            Effect.provideService(Ulid, deterministicUlid),
          ),
        ),
    };
  };
  return { deterministicUlid, run, recording };
};

export const required = <T>(value: T | null): T => {
  expect(value).not.toBeNull();
  return value as T;
};

export const u = (n: number) => `01K${String(n).padStart(23, '0')}`;

export const foreign = (
  value: object,
  _u: string,
  options: { _d?: boolean; _e?: string; _v?: string } = {},
): Entity<unknown> => ({
  value,
  meta: {
    _e: options._e ?? 'Item',
    _v: options._v ?? 'v1',
    _u,
    _d: options._d ?? false,
  },
});
