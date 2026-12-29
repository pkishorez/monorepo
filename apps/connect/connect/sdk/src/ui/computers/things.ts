import type { Cause } from 'effect';
import { Context, Effect, Equal, Layer, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Thing } from '../../connect/index.ts';
import { ConnectUi, latest } from '../connect-ui.ts';
import { Computers } from './computers.ts';
import type { AppComputers, ReadOnComputer } from './computers.ts';

export type { Thing };

export class Things extends Context.Service<
  Things,
  {
    /** The thing the address of the page names, as a card, a link, Back or Forward opened it, or `null`. */
    readonly changes: Stream.Stream<Thing | null>;
    /** Says that the App opened a thing itself, so that the address of the page names it. */
    readonly show: (thing: Thing) => Effect.Effect<void>;
    /** Says that the User closed or deleted it: `changes` is `null` again, and they stay in the App. */
    readonly leave: Effect.Effect<void>;
  }
>()('ConnectSdk/ui/Things') {
  /** The Shape's `data` entry: `null` while the address names no thing. */
  static readonly data = { schema: Schema.NullOr(Thing), initial: null };

  /** The build's `data` entry. */
  static readonly read = () => ({
    read: ({
      set,
    }: {
      readonly set: (value: Thing | null) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Things, ({ changes }) => Stream.runForEach(changes, set)),
  });

  /** The Command an Update asks for when the User opened a thing in the App. */
  static readonly show = Command.make('Things.show', {
    args: Thing.fields,
    run: (thing) => Effect.flatMap(Things, ({ show }) => show(thing)),
  });

  /** The Command an Update asks for when the User closed the thing. */
  static readonly leave = Command.make('Things.leave', {
    args: {},
    run: () => Effect.flatMap(Things, ({ leave }) => leave),
  });
}

export const thingsLayer = Layer.effect(
  Things,
  Effect.gen(function* () {
    const connectUi = yield* ConnectUi;
    const computers = yield* Computers;
    const told = yield* latest(
      Stream.map(connectUi['Things.Watch'](), ({ thing }) => thing),
      null,
    );
    const showItsComputer = (thing: Thing | null) =>
      thing === null
        ? Effect.void
        : Effect.flatMap(Stream.runHead(computers.changes), (now) =>
            now._tag === 'None' ||
            now.value.chosen === null ||
            now.value.chosen === thing.computerId
              ? Effect.void
              : computers.choose(thing.computerId),
          );
    const orWarn = Effect.catchCause((cause: Cause.Cause<unknown>) =>
      Effect.logWarning('Connect was not told what the App shows', cause),
    );
    return {
      changes: told.pipe(
        Stream.changesWith((left, right) => Equal.equals(left, right)),
        Stream.tap(showItsComputer),
      ),
      show: (thing) => orWarn(connectUi['Things.Show']({ thing })),
      leave: orWarn(connectUi['Things.Leave']()),
    };
  }),
);

export type HowIsThing = 'there' | 'gone' | 'away' | 'looking';

/**
 * How the thing the address names stands among the rows of its collection:
 * `there`, `gone` for good, `away` with its Computer while this device does
 * not know it, or `looking` until that is known.
 */
export const howIsThing = <Row>(
  { id, computerId }: Thing,
  computers: AppComputers | null,
  each: ReadonlyArray<ReadOnComputer<ReadonlyArray<Row>>> | null,
  idOf: (row: Row) => string,
): HowIsThing => {
  if (computers === null || each === null) return 'looking';
  if (!computers.all.some((one) => one.computerId === computerId))
    return 'gone';
  const on = each.find((one) => one.computerId === computerId);
  if (on === undefined) return 'looking';
  const { read, reachable } = on;
  const rows = read._tag === 'Pending' ? [] : (read.value ?? []);
  if (rows.some((row) => idOf(row) === id)) return 'there';
  if (!reachable) return 'away';
  return read._tag === 'Success' && !read.fetching && !read.stale
    ? 'gone'
    : 'looking';
};

/** What to say when it cannot be shown, such as “This todo isn’t there any more”, or `null`. */
export const thingLine = (
  how: HowIsThing,
  noun: string,
  { computerId }: Thing,
  computers: AppComputers | null,
): string | null => {
  if (how === 'gone') return `This ${noun} isn’t there any more`;
  if (how !== 'away') return null;
  const { name } = computers?.all.find(
    (one) => one.computerId === computerId,
  ) ?? { name: 'its Computer' };
  return `This ${noun} shows once ${name} is back`;
};
