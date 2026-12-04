import { Context, Effect, Layer, type Scope, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { HarnessCard } from '../../../contract/index.ts';
import type { CodeTable } from '../../db/index.ts';
import { type FakeOptions, fakeServices, fakeWorld } from '../../fake.ts';
import { Disk } from '../../services/disk/contract/index.ts';
import {
  Harnesses,
  type HarnessesService,
} from '../../services/harnesses/contract/index.ts';
import { withTable } from '../../tests/world.ts';
import { Code } from '../index.ts';

export interface Opening extends FakeOptions {
  readonly harnesses?: (fake: HarnessesService) => HarnessesService;
  readonly disk?: (memory: Disk['Service']) => Disk['Service'];
}

export const codeOn = (table: Layer.Layer<CodeTable>, options: Opening = {}) =>
  Effect.gen(function* () {
    const world = fakeWorld(options);
    const built = yield* Layer.build(
      fakeServices({ linger: '1 millis', ...options }, world),
    );
    const services = Context.add(
      Context.add(
        built,
        Harnesses,
        (options.harnesses ?? ((fake) => fake))(Context.get(built, Harnesses)),
      ),
      Disk,
      (options.disk ?? ((memory) => memory))(Context.get(built, Disk)),
    );
    const runtime = yield* Runtime.scoped(Code, {
      layer: Layer.merge(table, Layer.succeedContext(services)),
    });
    yield* runtime.root.until((code) => code._tag === 'Open');
    return {
      code: runtime.root.operations,
      root: runtime.root,
      tell: (message: Parameters<typeof runtime.root.send>[0]) =>
        Effect.sync(() => runtime.root.send(message)),
      knob: (fake: 'harnesses' | 'git', control: string, payload: unknown) =>
        Effect.orDie(world.control(`code.${fake}`, control, payload)),
    };
  });

export type Opened = Effect.Success<ReturnType<typeof codeOn>>;

export const onTable = <A, E>(
  test: (
    table: Layer.Layer<CodeTable>,
  ) => Effect.Effect<A, E, Scope.Scope | CodeTable>,
) =>
  withTable(
    Effect.gen(function* () {
      const table = Layer.succeedContext(yield* Effect.context<CodeTable>());
      return yield* test(table);
    }),
  );

export const inCode = <A, E>(
  test: (opened: Opened) => Effect.Effect<A, E, Scope.Scope | CodeTable>,
  options: Opening = {},
) => onTable((table) => Effect.flatMap(codeOn(table, options), test));

export const checked = <E>(
  cards: Stream.Stream<ReadonlyArray<HarnessCard>, E>,
) =>
  Effect.map(
    Stream.runHead(
      cards.pipe(
        Stream.filter((all) =>
          all.every(({ found }) => found._tag !== 'Checking'),
        ),
      ),
    ),
    (head) => (head._tag === 'Some' ? head.value : []),
  );

export const foundOf = (cards: ReadonlyArray<HarnessCard>) =>
  Object.fromEntries(cards.map(({ harness, found }) => [harness, found._tag]));
