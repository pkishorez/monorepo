import { Effect, Schema, Stream } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Actor } from '../public.ts';
import type { OperationsOf, SelfOf, UpdatesOf, WorkersOf } from '../types.ts';

const KettleShape = Actor.define('Kettle', {
  model: { boils: Schema.Number },
  state: { Cold: {}, Boiling: { since: Schema.Number } },
  message: { Started: { at: Schema.Number }, Boiled: {} },
});

const cold: UpdatesOf<typeof KettleShape, 'Cold'> = {
  Started: ({ at }, { state }) => {
    expectTypeOf(state).toEqualTypeOf<{ readonly _tag: 'Cold' }>();
    return { state: { _tag: 'Boiling', since: at } };
  },
};

const boiling: UpdatesOf<typeof KettleShape, 'Boiling'> = {
  Boiled: (_, { model, state }) => {
    expectTypeOf(state.since).toEqualTypeOf<number>();
    return { model: { boils: model.boils + 1 }, state: { _tag: 'Cold' } };
  },
};

const whistle = (self: SelfOf<typeof KettleShape, 'Boiling'>) =>
  Effect.flatMap(self.get, ({ state }) => {
    expectTypeOf(state.since).toEqualTypeOf<number>();
    return Effect.never;
  });

const whistles: WorkersOf<typeof KettleShape, 'Boiling'> = {
  whistle: { run: whistle },
};

/* Parts written outside `build` for one State's block, typed from the Shape. */

describe('UpdatesOf, WorkersOf and SelfOf for one State', () => {
  it('fit that State’s block in `build`', () => {
    const Kettle = KettleShape.build({
      init: () => ({ model: { boils: 0 }, state: { _tag: 'Cold' } }),
      states: {
        Cold: { on: cold },
        Boiling: { on: boiling, workers: whistles },
      },
    });
    expect(Kettle.blueprint.state['Boiling']!.workers).toEqual([
      { name: 'whistle', kind: 'state' },
    ]);
  });
});

const TeapotShape = Actor.define('Teapot', {
  model: { cups: Schema.Number },
  state: { Empty: {}, Full: { cups: Schema.Number } },
  message: { Poured: {} },
  operations: {
    cups: { result: Schema.Number },
    pour: { args: { cups: Schema.Number }, result: Schema.Boolean },
    level: { stream: Schema.Number },
  },
});

const answers = {
  cups: (self) => {
    expectTypeOf(self.until).toBeFunction();
    return Effect.map(self.get, ({ model }) => model.cups);
  },
  pour: (self, { cups }) => {
    expectTypeOf(cups).toEqualTypeOf<number>();
    return Effect.as(self.send({ _tag: 'Poured' }), cups > 0);
  },
  level: (self) => Stream.map(self.changes, ({ model }) => model.cups),
} satisfies OperationsOf<typeof TeapotShape>;

const misanswered: OperationsOf<typeof TeapotShape> = {
  // @ts-expect-error `cups` answers a number, as `define` declares
  cups: () => Effect.succeed('three'),
};

describe('OperationsOf', () => {
  it('fits the top of `build`, each answer typed by what `define` declares', () => {
    const Teapot = TeapotShape.build({
      init: () => ({ model: { cups: 0 }, state: { _tag: 'Empty' } }),
      operations: answers,
    });
    expect(Teapot.blueprint.top.operations).toEqual(['cups', 'pour', 'level']);
    expect(Object.keys(misanswered)).toEqual(['cups']);
  });
});
