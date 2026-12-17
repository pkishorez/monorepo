import { html as markup } from 'lit-html';
import { repeat } from 'lit-html/directives/repeat.js';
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
import { View, readChild, readChildren } from '../view/public.ts';
import type { AnyView } from '../../../shared/app/index.ts';
import type { ViewOf } from '../view/types.ts';

const CounterView = View.make(Counter, (self) => {
  drew(self);
  return markup`<output>${self.model.count}</output>`;
});

const RowView = View.make(Row, (self) => {
  drew(self);
  const { model, props } = self;
  return markup`<li data-selected=${props.selected}>${model.text}:${model.bumps}</li>`;
});

const HeaderView = View.make(Header, (self) => {
  drew(self);
  return markup`<h1>${self.model.clicks}</h1>`;
});

const ListView = View.make(List, (self) => {
  drew(self);
  const { model, children } = self;
  const rows = repeat(children.rows, (row) => row.path, RowView);
  return markup`<section><h2>${model.title}</h2>${HeaderView(children.header)}<ul>${rows}</ul></section>`;
});

const HoldingView = View.make(List, (self) => {
  drew(self);
  const rows = holding(self.children.rows);
  return markup`<ul>${repeat(rows, (row) => row.path, RowView)}</ul>`;
});

const SummingView = View.make(List, (self) => {
  drew(self);
  const rows = readChildren(self, self.children.rows);
  return markup`<p>bumps:${rows.reduce((sum, row) => sum + row.model.bumps, 0)}</p>`;
});

const PickingView = View.make(List, (self) => {
  drew(self);
  const { header, rows } = self.children;
  const busy = readChild(self, header, ({ model }) => model.clicks > 1);
  const selected = readChildren(self, rows, ({ props }) => props.selected);
  return markup`<p>busy:${busy} ${selected.join(',')}</p>`;
});

const SummaryView = View.make(List, (self) => {
  drew(self);
  const { header, rows } = self.children;
  const clicks = readChild(self, header, ({ model }) => model.clicks);
  const texts = readChildren(self, rows, ({ model }) => model.text);
  return markup`<p>${self.model.title} ${clicks ?? 'gone'} ${texts.join('')}</p>`;
});

const ShelfView = View.make(Shelf, (self) => {
  drew(self);
  return repeat(holding(self.children.lists), (list) => list.path, SummaryView);
});

const LampView = View.make(Lamp, (self) => {
  drew(self);
  const { shade } = self.children;
  return markup`<div>${shade && HeaderView(shade)}</div>`;
});

const EditorView = View.make(Editor, (self) => {
  drew(self);
  const { _tag, state, model } = self;
  const status =
    _tag === 'Saving'
      ? markup`<p>saving since ${state.since}</p>`
      : markup`<p>editing</p>`;
  return markup`<form><input .value=${model.draft} readonly />${status}</form>`;
});

const GreetingView = View.make(Greeting, (self) => {
  drew(self);
  const { status, value } = self.data.hello;
  return markup`<p>${status}:${String(value)}</p>`;
});

const pageOf = (ticker: AnyView<any>) => {
  const TickerView = ticker as ViewOf<typeof Ticker>;
  return View.make(Page, (self) => {
    drew(self);
    return markup`<main>${TickerView(self.children.ticker)}</main>`;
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
