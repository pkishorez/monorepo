import { Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../core/index.ts';
import type { Runtime } from '../../core/index.ts';
import type { AppRuntime, Attachment, Step } from '../types.ts';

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
expectTypeOf(app.seeking).toEqualTypeOf<Step<typeof Counter> | null>();
expectTypeOf(app.seek).parameter(0).toEqualTypeOf<number | null>();
expectTypeOf(app.toHead).toEqualTypeOf<() => void>();
