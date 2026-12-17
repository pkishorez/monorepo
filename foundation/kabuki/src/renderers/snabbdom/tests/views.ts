import type { AnyView } from '../../../shared/app/index.ts';
import {
  Counter,
  Editor,
  Greeting,
  Header,
  Lamp,
  List,
  Page,
  Row,
  Shelf,
} from '../../tests/fixture/actors.ts';
import type { Ticker } from '../../tests/fixture/actors.ts';
import { drew, holding } from '../../tests/fixture/seen.ts';
import { View, h, readChild, readChildren } from '../view/public.ts';
import type { ViewOf } from '../view/types.ts';

const CounterView = View.make(Counter, (self) => {
  drew(self);
  return h('output', self.model.count);
});

export const RowView = View.make(Row, (self) => {
  drew(self);
  return h(
    'li',
    { attrs: { 'data-selected': String(self.props.selected) } },
    `${self.model.text}:${self.model.bumps}`,
  );
});

const HeaderView = View.make(Header, (self) => {
  drew(self);
  return h('h1', self.model.clicks);
});

const ListView = View.make(List, (self) => {
  drew(self);
  const { model, children } = self;
  return h('section', [
    h('h2', model.title),
    HeaderView(children.header),
    h('ul', children.rows.map(RowView)),
  ]);
});

const HoldingView = View.make(List, (self) => {
  drew(self);
  return h('ul', holding(self.children.rows).map(RowView));
});

const SummingView = View.make(List, (self) => {
  drew(self);
  const rows = readChildren(self, self.children.rows);
  return h('p', `bumps:${rows.reduce((sum, row) => sum + row.model.bumps, 0)}`);
});

const PickingView = View.make(List, (self) => {
  drew(self);
  const { header, rows } = self.children;
  const busy = readChild(self, header, ({ model }) => model.clicks > 1);
  const selected = readChildren(self, rows, ({ props }) => props.selected);
  return h('p', `busy:${String(busy)} ${selected.join(',')}`);
});

const SummaryView = View.make(List, (self) => {
  drew(self);
  const { header, rows } = self.children;
  const clicks = readChild(self, header, ({ model }) => model.clicks);
  const texts = readChildren(self, rows, ({ model }) => model.text);
  return h('p', `${self.model.title} ${clicks ?? 'gone'} ${texts.join('')}`);
});

const ShelfView = View.make(Shelf, (self) => {
  drew(self);
  return h('div', holding(self.children.lists).map(SummaryView));
});

const LampView = View.make(Lamp, (self) => {
  drew(self);
  const { shade } = self.children;
  return h('div', [shade && HeaderView(shade)]);
});

const EditorView = View.make(Editor, (self) => {
  drew(self);
  const { _tag, state, model } = self;
  return h('form', [
    h('input', { props: { value: model.draft } }),
    _tag === 'Saving'
      ? h('p', `saving since ${state.since}`)
      : h('p', 'editing'),
  ]);
});

const GreetingView = View.make(Greeting, (self) => {
  drew(self);
  const { status, value } = self.data.hello;
  return h('p', `${status}:${String(value)}`);
});

const pageOf = (ticker: AnyView<any>) => {
  const TickerView = ticker as ViewOf<typeof Ticker>;
  return View.make(Page, (self) => {
    drew(self);
    return h('main', [TickerView(self.children.ticker)]);
  });
};

export const views = {
  counter: CounterView,
  list: ListView,
  holding: HoldingView,
  summing: SummingView,
  picking: PickingView,
  shelf: ShelfView,
  lamp: LampView,
  editor: EditorView,
  greeting: GreetingView,
  page: pageOf,
};
