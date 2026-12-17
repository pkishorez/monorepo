import { Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import type { Runtime, Snapshot } from '../../../../core/index.ts';
import type { AppRuntime, Attachment } from '../../../../shared/app/types.ts';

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
