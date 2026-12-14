import { Effect } from 'effect';
import type { Context } from 'effect';
import type { ReplicaStorageError, Requiring } from '../../contract/index.js';

export interface Target {
  readonly key: string;
  readonly writes: Readonly<Record<string, (...args: Array<any>) => void>>;
  readonly confirms: Readonly<
    Record<
      string,
      (...args: Array<any>) => Effect.Effect<void, ReplicaStorageError>
    >
  >;
  readonly refreshed: Effect.Effect<void, ReplicaStorageError>;
}

export interface Writes {
  readonly at: (source: unknown) => Target;
  readonly group: (source: unknown) => {
    readonly refresh: Effect.Effect<void, ReplicaStorageError>;
  };
}

export type Requirements = Readonly<
  Record<string, Requiring<unknown> & Context.Key<any, any>>
>;

type WritesOf<D> = D extends { readonly '~writes'?: infer W } ? W : never;

export type OptimisticOf<D> =
  WritesOf<D> extends { readonly optimistic: infer O } ? O : never;

export type CommitOf<D> =
  WritesOf<D> extends { readonly commit: infer C } ? C : never;

export type OptimisticHandles<D extends Requirements> = {
  readonly [Field in keyof D]: OptimisticOf<D[Field]>;
};

export type CommitHandles<D extends Requirements> = {
  readonly [Field in keyof D]: CommitOf<D[Field]>;
};

export interface Shape {
  readonly at: (keys?: unknown) => unknown;
  readonly group: (selection?: unknown) => unknown;
}

export type Shapes = Readonly<Record<string, Shape>>;

type Touched = Map<string, Target>;

const each = <A, B>(
  record: Readonly<Record<string, A>>,
  change: (value: A) => B,
): Readonly<Record<string, B>> =>
  Object.fromEntries(
    Object.entries(record).map(([field, value]) => [field, change(value)]),
  );

export const optimisticHandles = (
  writes: Writes,
  shapes: Shapes,
  touched: Touched,
): Readonly<Record<string, unknown>> =>
  each(shapes, (shape) => ({
    at: (keys?: unknown) => {
      const target = writes.at(shape.at(keys));
      return each(target.writes, (write) => (...args: Array<unknown>) => {
        touched.set(target.key, target);
        write(...args);
      });
    },
  }));

export const commitHandles = (
  writes: Writes,
  shapes: Shapes,
  work: Array<Effect.Effect<void, ReplicaStorageError>>,
): Readonly<Record<string, unknown>> =>
  each(shapes, (shape) => ({
    at: (keys?: unknown) =>
      each(
        writes.at(shape.at(keys)).confirms,
        (confirm) =>
          (...args: Array<unknown>) =>
            void work.push(confirm(...args)),
      ),
    group: (selection?: unknown) => ({
      refresh: () =>
        void work.push(writes.group(shape.group(selection ?? {})).refresh),
    }),
  }));

export const refreshAll = (touched: Touched) =>
  Effect.forEach(
    touched.values(),
    (target) => Effect.ignoreCause(target.refreshed),
    { concurrency: 'unbounded', discard: true },
  );
