import { type Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type {
  ActionsOf,
  AnyDefinition,
  StreamAction,
} from '@kestack/connect-plugin-contract';
import { client } from '../client.js';
import {
  ComputerGroup,
  type PluginCollection,
  sessionHere,
  type Transport,
  usable,
} from '../shared/index.js';

type Identified = { readonly id: string };

export type ListsOf<D> =
  ActionsOf<D> extends infer A
    ? A extends StreamAction<any, undefined, infer O, any>
      ? O extends { readonly Type: ReadonlyArray<Identified> }
        ? A
        : never
      : never
    : never;

export type RowOf<X> = X extends {
  readonly output: { readonly Type: ReadonlyArray<infer Row extends object> };
}
  ? Row
  : never;

const usableOf = (computer: string) =>
  sessionHere.pipe(
    Stream.map(({ computers }) =>
      computers.some((each) => each.id === computer && usable(each)),
    ),
    Stream.changes,
  );

type ListAction = {
  readonly name: string;
  readonly output: Schema.$Array<Schema.Codec<Identified, any>>;
};

type Lists = Record<
  string,
  () => Stream.Stream<ReadonlyArray<Identified>, unknown, Transport>
>;

export const collection = <
  const Name extends string,
  D extends AnyDefinition,
  X extends ListsOf<D>,
>(
  name: Name,
  options: { readonly plugin: D; readonly from: X },
): PluginCollection<Name, RowOf<X>> => {
  const from = options.from as unknown as ListAction;
  const { on } = client(options.plugin);
  return Replica.collection(name, {
    group: ComputerGroup,
    schema: from.output.value,
    id: 'id',
    gate: ({ computer }) => usableOf(computer),
    gcTime: '30 seconds',
    sync: ({ computer }) =>
      Sync.snapshot({
        subscribe: () => (on(computer) as unknown as Lists)[from.name]!(),
      }),
  }) as unknown as PluginCollection<Name, RowOf<X>>;
};
