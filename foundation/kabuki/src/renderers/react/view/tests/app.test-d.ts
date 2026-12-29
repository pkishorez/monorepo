import { Context, Effect, Layer, Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import type { Runtime, Snapshot } from '../../../../core/index.ts';
import type {
  AppRuntime,
  AppSetup,
  Attachment,
} from '../../../../shared/app/types.ts';
import { Kabuki, View } from '../public.ts';

const Counter = Actor.define('Counter', {
  model: { count: Schema.Number },
  message: { Bumped: {} },
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});

declare const app: AppRuntime<typeof Counter>;

expectTypeOf(app).toExtend<AppRuntime>();
const any: AppRuntime = app;
const tool: Attachment = (seen) => {
  void seen.runtime?.snapshot.root.model;
  return () => {};
};
tool(app);
void any;

expectTypeOf(app.runtime).toEqualTypeOf<Runtime<typeof Counter> | null>();
expectTypeOf(app.seeking).toEqualTypeOf<Snapshot<typeof Counter> | null>();
expectTypeOf(app.seek).parameter(0).toEqualTypeOf<Snapshot<typeof Counter>>();
expectTypeOf(app.fork).parameter(0).toEqualTypeOf<Snapshot<typeof Counter>>();
expectTypeOf(app.toHead).toEqualTypeOf<() => void>();

class Clock extends Context.Service<
  Clock,
  { readonly now: Effect.Effect<number> }
>()('test/Clock') {}
const Timed = Actor.define('Timed', { requires: [Clock] }).build({
  workers: { tick: { run: () => Effect.flatMap(Clock, () => Effect.never) } },
});
const clock = Layer.succeed(Clock, { now: Effect.succeed(0) });
const CounterView = View.make(Counter, () => null);
const TimedView = View.make(Timed, () => null);

View.app(CounterView);
View.app(TimedView, { layer: clock });
// @ts-expect-error the tree Requires Clock: a Layer must give it
View.app(TimedView);
// @ts-expect-error a Layer that gives nothing leaves Clock missing
View.app(TimedView, { layer: Layer.empty });
const promised: AppSetup<Clock> = {};
// @ts-expect-error a Layer that may be missing gives nothing for sure
View.app(TimedView, promised);

declare const runtime: Runtime<typeof Counter>;
Kabuki({ of: runtime, view: CounterView });
// @ts-expect-error a View of another Actor cannot draw this Runtime
Kabuki({ of: runtime, view: TimedView });
