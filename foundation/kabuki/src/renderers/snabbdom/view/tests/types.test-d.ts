import { Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import type { AppRuntime, Attachment } from '../../../../shared/app/types.ts';
import { Editor, Header, Row } from '../../../tests/fixture/actors.ts';
import { View, h, isLive, readChild, readChildren } from '../public.ts';
import type { ChildData, Handle, ViewProps } from '../types.ts';

View.make(Editor, ({ _tag, state }) =>
  _tag === 'Saving' ? String(state.since) : null,
);
View.make(Editor, ({ state }) =>
  // @ts-expect-error `since` exists only in Saving
  String(state.since),
);
View.make(Row, ({ props }) => (props.selected ? 'on' : 'off'));
View.make(
  Row,
  ({ props }) =>
    // @ts-expect-error Row's Props have no `title`
    props.title,
);
View.make(
  Row,
  // @ts-expect-error a View draws one root, never several
  () => [h('p'), h('p')],
);

const Lamp = Actor.define('Lamp', {
  model: Schema.Struct({ on: Schema.Boolean }),
}).build({
  init: () => ({ model: { on: false } }),
  children: {
    header: Actor.child(Header),
    shade: Actor.child(Header, { while: ({ model }) => model.on }),
    rows: Actor.child(Row, {
      each: () => ['a'],
      input: (_, id) => ({ text: id }),
      props: () => ({ selected: false }),
    }),
  },
});

const RowView = View.make(Row, (self) => {
  // @ts-expect-error Snabbdom draws no `root` for a View to spread
  void self.root;
  return h('li', self.model.text);
});

View.make(Lamp, (self) => {
  const { children } = self;
  expectTypeOf(readChild(self, children.header)).toEqualTypeOf<
    ChildData<typeof Header> | undefined
  >();
  expectTypeOf(
    readChildren(self, children.rows, ({ model }) => model.bumps),
  ).toEqualTypeOf<ReadonlyArray<number>>();
  expectTypeOf(isLive(self)).toEqualTypeOf<boolean>();
  // @ts-expect-error `shade` is there only while its test holds
  void children.shade.path;
  return h('ul', [
    ...children.rows.map(RowView),
    children.shade && RowsHeader(children.shade),
  ]);
});

const RowsHeader = View.make(Header, ({ model }) => h('h1', model.clicks));

const aRow = null! as Handle<typeof Row>;
const aHeader = null! as Handle<typeof Header>;
RowView(aRow);
// @ts-expect-error a parent View hands only the Instance: data is Props
RowView(aRow, { selected: true });
// @ts-expect-error a Handle carries its Actor: another's does not fit
RowView(aHeader);
expectTypeOf<ViewProps<typeof Row>['model']>().toEqualTypeOf<{
  readonly text: string;
  readonly bumps: number;
}>();

const App = View.app(RowsHeader);
const tool: Attachment = (app) => {
  void app.runtime?.snapshot.root.model;
  return () => {};
};
View.part((self) => {
  const app = App.readRuntime(self);
  expectTypeOf(app).toEqualTypeOf<AppRuntime<typeof Header>>();
  tool(app);
  return null;
});
