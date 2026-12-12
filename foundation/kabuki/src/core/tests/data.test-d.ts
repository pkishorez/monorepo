import { Context, Effect, Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import type { Runtime } from '../public.ts';
import { Actor } from '../public.ts';
import type { Types } from '../actor/index.ts';
import type { Needs } from '../runtime/index.ts';
import type {
  DataEntry,
  InstanceOf,
  Kept,
  SelfOf,
  UpdatesOf,
  WorkersOf,
} from '../types.ts';

class Tasks extends Context.Service<
  Tasks,
  { readonly get: (id: string) => Effect.Effect<{ readonly title: string }> }
>()('test/Tasks') {}

class Other extends Context.Service<Other, { readonly x: number }>()(
  'test/Other',
) {}

const Task = Schema.Struct({ title: Schema.String });

const Panel = Actor.define('Panel', {
  requires: [Tasks],
  model: { taskId: Schema.String },
  message: { Picked: { id: Schema.String } },
  data: {
    online: { schema: Schema.Boolean, initial: true },
    task: { schema: Task },
    label: { schema: Schema.Number, initial: 'none' },
  },
});

type Data = {
  readonly online: DataEntry<boolean, boolean>;
  readonly task: DataEntry<{ readonly title: string }, null>;
  readonly label: DataEntry<number, 'none'>;
};

expectTypeOf<InstanceOf<typeof Panel>['data']>().toEqualTypeOf<Data>();
expectTypeOf<DataEntry<string, null>>().toEqualTypeOf<
  | { readonly status: 'initial'; readonly value: null }
  | { readonly status: 'changing' | 'ready'; readonly value: string }
>();
declare const entry: DataEntry<string, null>;
if (entry.status === 'initial') expectTypeOf(entry.value).toEqualTypeOf<null>();
else expectTypeOf(entry.value).toEqualTypeOf<string>();

export const PanelLive = Panel.build({
  init: () => ({ model: { taskId: 'a' } }),
  on: {
    Picked: ({ id }, { data }) => {
      expectTypeOf(data).toEqualTypeOf<Data>();
      return { model: { taskId: id } };
    },
  },
  data: {
    online: {
      read: ({ set }) => {
        expectTypeOf(set).toEqualTypeOf<
          (value: boolean) => Effect.Effect<void>
        >();
        return set(true);
      },
    },
    task: {
      args: (held) => {
        expectTypeOf(held).not.toHaveProperty('data');
        return { id: held.model.taskId };
      },
      read: ({ args, set }) =>
        Effect.flatMap(
          Tasks.use((tasks) => tasks.get(args.id)),
          set,
        ),
    },
    label: { read: ({ set }) => set(1) },
  },
  workers: {
    show: {
      while: ({ data }) => {
        expectTypeOf(data).toEqualTypeOf<Data>();
        return data.task.status === 'ready';
      },
      run: (self) =>
        Effect.map(self.get, ({ data }) => {
          expectTypeOf(data).toEqualTypeOf<Data>();
        }),
    },
  },
  children: {
    bare: Actor.child(Actor.define('Bare', {}).build({}), {
      while: ({ data }) => data.online.value,
    }),
  },
});

expectTypeOf<Types<typeof PanelLive>['data']>().toEqualTypeOf<Data>();
declare const running: Runtime<typeof PanelLive>;
expectTypeOf(running.root.data).toEqualTypeOf<Data>();
expectTypeOf(running.snapshot.root.data).toEqualTypeOf<
  | {
      readonly online?: Kept<boolean>;
      readonly task?: Kept<{ readonly title: string }>;
      readonly label?: Kept<number>;
    }
  | undefined
>();
expectTypeOf<Needs<typeof PanelLive>>().toEqualTypeOf<Tasks>();

expectTypeOf<SelfOf<typeof Panel>['get']>().toEqualTypeOf<
  Effect.Effect<InstanceOf<typeof Panel>>
>();
declare const updates: UpdatesOf<typeof Panel>;
expectTypeOf<
  Parameters<NonNullable<typeof updates.Picked>>[1]['data']
>().toEqualTypeOf<Data>();
declare const workers: WorkersOf<typeof Panel>;
expectTypeOf(workers).toBeObject();

Panel.build({
  init: () => ({ model: { taskId: 'a' } }),
  on: { Picked: () => ({}) },
  data: {
    // @ts-expect-error: online holds a boolean
    online: { read: ({ set }) => set('yes') },
    task: { read: () => Effect.never },
    label: { read: () => Effect.never },
  },
});

Panel.build({
  init: () => ({ model: { taskId: 'a' } }),
  on: { Picked: () => ({}) },
  data: {
    online: { read: () => Effect.never },
    // @ts-expect-error: Other is not in its Requires
    task: { read: () => Other.use(() => Effect.void) },
    label: { read: () => Effect.never },
  },
});

Panel.build({
  init: () => ({ model: { taskId: 'a' } }),
  on: { Picked: () => ({}) },
  // @ts-expect-error: `label` is not read
  data: {
    online: { read: () => Effect.never },
    task: { read: () => Effect.never },
  },
});

Panel.build({
  init: () => ({ model: { taskId: 'a' } }),
  on: { Picked: () => ({}) },
  data: {
    online: { read: () => Effect.never },
    task: { read: () => Effect.never },
    label: { read: () => Effect.never },
    // @ts-expect-error: `extra` is not declared
    extra: { read: () => Effect.never },
  },
});

Actor.define('Plain', {}).build({
  // @ts-expect-error: nothing to read
  data: { x: { read: () => Effect.never } },
});

expectTypeOf<
  InstanceOf<ReturnType<typeof Actor.define<'Plain', {}>>>['data']
>().toEqualTypeOf<{}>();
