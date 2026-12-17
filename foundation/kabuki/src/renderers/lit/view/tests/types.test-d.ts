import { Context, Layer, Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import { List, Row } from '../../../tests/fixture/actors.ts';
import { View, isLive, readChild, readChildren } from '../public.ts';
import type { ChildData, ViewOf, ViewProps } from '../types.ts';

const RowView = View.make(Row, (self) => {
  expectTypeOf(self).toEqualTypeOf<ViewProps<typeof Row>>();
  expectTypeOf(self.model.bumps).toEqualTypeOf<number>();
  // @ts-expect-error: Row takes no such Message
  self.send({ _tag: 'Nope' });
  return null;
});

expectTypeOf(RowView).toEqualTypeOf<ViewOf<typeof Row>>();

View.make(List, (self) => {
  const { header, rows } = self.children;
  expectTypeOf(
    readChild(self, header, ({ model }) => model.clicks),
  ).toEqualTypeOf<number | undefined>();
  expectTypeOf(readChildren(self, rows)).toEqualTypeOf<
    ReadonlyArray<ChildData<typeof Row>>
  >();
  expectTypeOf(isLive(self)).toEqualTypeOf<boolean>();
  // @ts-expect-error: a Child is read through self
  readChild(header);
  // @ts-expect-error: the header is no Row
  RowView(header);
  return rows.map(RowView);
});

expectTypeOf(View.lazy(Row, async () => ({ default: RowView }))).toExtend<
  ViewOf<typeof Row>
>();
// @ts-expect-error: the module's View is of another Actor
View.lazy(List, async () => ({ default: RowView }));

class Clock extends Context.Service<Clock, { readonly now: number }>()(
  'test/Clock',
) {}

const Timed = Actor.define('Timed', {
  requires: [Clock],
  model: { at: Schema.Number },
}).build({ init: () => ({ model: { at: 0 } }) });
const TimedView = View.make(Timed, () => null);

const clock = Layer.succeed(Clock, { now: 1 });
View.app(TimedView, { layer: clock });
// @ts-expect-error: nothing gives Clock
View.app(TimedView);
