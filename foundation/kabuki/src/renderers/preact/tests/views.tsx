/* @jsxImportSource preact */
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
import { View, useChild, useChildren } from '../view/public.ts';
import type { AnyView } from '../../../shared/app/index.ts';
import type { ViewOf } from '../view/types.ts';

const CounterView = View.make(Counter, (self) => {
  drew(self);
  return <output>{self.model.count}</output>;
});

const RowView = View.make(Row, (self) => {
  drew(self);
  return (
    <li data-selected={self.props.selected}>
      {self.model.text}:{self.model.bumps}
    </li>
  );
});

const HeaderView = View.make(Header, (self) => {
  drew(self);
  return <h1>{self.model.clicks}</h1>;
});

const ListView = View.make(List, (self) => {
  drew(self);
  const { model, children } = self;
  return (
    <section>
      <h2>{model.title}</h2>
      <HeaderView instance={children.header} />
      <ul>
        {children.rows.map((row) => (
          <RowView key={row.path} instance={row} />
        ))}
      </ul>
    </section>
  );
});

const HoldingView = View.make(List, (self) => {
  drew(self);
  return (
    <ul>
      {holding(self.children.rows).map((row) => (
        <RowView key={row.path} instance={row} />
      ))}
    </ul>
  );
});

const SummingView = View.make(List, (self) => {
  drew(self);
  const rows = useChildren(self.children.rows);
  return <p>bumps:{rows.reduce((sum, row) => sum + row.model.bumps, 0)}</p>;
});

const PickingView = View.make(List, (self) => {
  drew(self);
  const { header, rows } = self.children;
  const busy = useChild(header, ({ model }) => model.clicks > 1);
  const selected = useChildren(rows, ({ props }) => props.selected);
  return (
    <p>
      busy:{String(busy)} {selected.join(',')}
    </p>
  );
});

const SummaryView = View.make(List, (self) => {
  drew(self);
  const clicks = useChild(self.children.header, ({ model }) => model.clicks);
  const texts = useChildren(self.children.rows, ({ model }) => model.text);
  return (
    <p>
      {self.model.title} {clicks ?? 'gone'} {texts.join('')}
    </p>
  );
});

const ShelfView = View.make(Shelf, (self) => {
  drew(self);
  return holding(self.children.lists).map((list) => (
    <SummaryView key={list.path} instance={list} />
  ));
});

const LampView = View.make(Lamp, (self) => {
  drew(self);
  const { shade } = self.children;
  return <div>{shade && <HeaderView instance={shade} />}</div>;
});

const EditorView = View.make(Editor, (self) => {
  drew(self);
  const { _tag, state, model } = self;
  return (
    <form>
      <input value={model.draft} readOnly />
      {_tag === 'Saving' ? <p>saving since {state.since}</p> : <p>editing</p>}
    </form>
  );
});

const GreetingView = View.make(Greeting, (self) => {
  drew(self);
  const { status, value } = self.data.hello;
  return (
    <p>
      {status}:{String(value)}
    </p>
  );
});

const pageOf = (ticker: AnyView<any>) => {
  const TickerView = ticker as ViewOf<typeof Ticker>;
  return View.make(Page, (self) => {
    drew(self);
    return (
      <main>
        <TickerView instance={self.children.ticker} />
      </main>
    );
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
