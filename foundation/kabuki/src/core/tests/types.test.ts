import { Effect, Queue, Schema } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Actor, Command, Runtime, Snapshot } from '../public.ts';
import type {
  DataOf,
  OperationsOf,
  SelfOf,
  UpdatesOf,
  WorkersOf,
} from '../types.ts';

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
  level: (self) =>
    Effect.gen(function* () {
      const changes = yield* self.changes;
      const levels = yield* Queue.unbounded<number>();
      yield* Queue.take(changes).pipe(
        Effect.flatMap(({ model }) => Queue.offer(levels, model.cups)),
        Effect.forever,
        Effect.forkScoped,
      );
      return Queue.asDequeue(levels);
    }),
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

const GreetedShape = Actor.define('Greeted', {
  input: { name: Schema.String },
  model: { name: Schema.String },
  data: {
    online: { schema: Schema.Boolean, initial: true },
  },
  operations: {
    clear: { args: {}, result: Schema.String },
    note: {
      args: { prefix: Schema.optionalKey(Schema.String) },
      result: Schema.String,
    },
  },
});

const greetedData: DataOf<typeof GreetedShape> = {
  online: {
    read: ({ set }) => {
      expectTypeOf(set).toEqualTypeOf<
        (value: boolean) => Effect.Effect<void>
      >();
      return set(true);
    },
  },
};

const Greeted = GreetedShape.build({
  init: ({ name }) => ({ model: { name } }),
  data: greetedData,
  operations: {
    clear: (self) => Effect.map(self.get, ({ model }) => model.name),
    note: (self, { prefix }) =>
      Effect.map(self.get, ({ model }) => `${prefix ?? ''}${model.name}`),
  },
});

const OptionalInput = Actor.define('OptionalInput', {
  input: Schema.UndefinedOr(Schema.Struct({ name: Schema.String })),
  model: { name: Schema.String },
}).build({
  init: (input) => ({ model: { name: input?.name ?? 'guest' } }),
});

describe('DataOf, Command shorthand, required Input and optional empty Operation args', () => {
  it('checks Input on Snapshot.init, Runtime.make and Runtime.scoped', () => {
    const snap = Snapshot.init(Greeted, { name: 'ada' });
    expect(snap.root.model).toEqual({ name: 'ada' });
    expect(Snapshot.init(OptionalInput).root.model).toEqual({ name: 'guest' });
    expect(Snapshot.init(OptionalInput, { name: 'ada' }).root.model).toEqual({
      name: 'ada',
    });

    const checkTypes = () => {
      // @ts-expect-error Greeted requires input
      Snapshot.init(Greeted);
      // @ts-expect-error Greeted input.name is a string
      Snapshot.init(Greeted, { name: 42 });
      // @ts-expect-error Greeted requires input when no snapshot is given
      Runtime.make(Greeted);
      // @ts-expect-error Greeted requires input when no snapshot is given
      Runtime.make(Greeted, { running: false });
      // @ts-expect-error Greeted input.name is a string
      Runtime.make(Greeted, { input: { name: 42 } });
      // @ts-expect-error Greeted requires input when no snapshot is given
      Runtime.scoped(Greeted);
      void Runtime.make(Greeted, { input: { name: 'ada' }, running: false });
      void Runtime.make(Greeted, { snapshot: snap, running: false });
      void Runtime.scoped(Greeted, { input: { name: 'ada' } });
      void Runtime.scoped(Greeted, { snapshot: snap });
      void Runtime.make(OptionalInput, { running: false });
      void Runtime.scoped(OptionalInput);
    };
    expect(checkTypes).toBeTypeOf('function');
  });

  it('allows omitting empty or all-optional struct args on an Operation', async () => {
    const runtime = Runtime.make(Greeted, { input: { name: 'ada' } });
    try {
      expect(await Effect.runPromise(runtime.root.operations.clear())).toBe(
        'ada',
      );
      expect(await Effect.runPromise(runtime.root.operations.clear({}))).toBe(
        'ada',
      );
      expect(await Effect.runPromise(runtime.root.operations.note())).toBe(
        'ada',
      );
      expect(
        await Effect.runPromise(
          runtime.root.operations.note({ prefix: 'hi ' }),
        ),
      ).toBe('hi ada');
    } finally {
      await runtime.dispose();
    }
  });

  it('accepts plain field maps in Command.make args', () => {
    const ping = Command.make('ping', {
      args: { id: Schema.Number },
      run: ({ id }) => {
        expectTypeOf(id).toEqualTypeOf<number>();
        return Effect.void;
      },
    });
    const asked = ping({ id: 7 });
    expect(asked).toEqual({ name: 'ping', args: { id: 7 } });
    const bad = () => {
      // @ts-expect-error id must be a number
      ping({ id: 'seven' });
    };
    expect(bad).toBeTypeOf('function');
  });
});
