import { describe, expect, it, vi } from 'vitest';
import { View, h, html, isLive, readChild } from '../public.ts';
import { Board, Cell, boards, flush } from './board.ts';

const { board, cell, html: shown, look, show } = boards();

describe('a View that throws', () => {
  it('outside any error View stays as last drawn, is told once, and is drawn again by its next change', async () => {
    const told = vi.fn();
    vi.stubGlobal('reportError', told);
    const Frail = View.make(Cell, ({ model }) => {
      if (model.look === 'bad') throw new Error('broke');
      return h('p', model.look);
    });
    board(({ model, children }) =>
      h('div', [model.look, ...children.cells.slice(0, 2).map(Frail)]),
    );
    cell('a', 'bad');
    cell('b', 'fine');
    await flush();
    expect(shown()).toBe('<div><p>p</p><p>fine</p></div>');
    expect(told).toHaveBeenCalledOnce();
    look('x');
    cell('a', 'well');
    await flush();
    expect(shown()).toBe('<div>x<p>well</p><p>fine</p></div>');
  });

  it('the first time is empty, and the rest of the page is drawn', async () => {
    vi.stubGlobal('reportError', vi.fn());
    const Frail = View.make(Cell, ({ model }) => {
      if (model.look === 'p') throw new Error('broke');
      return h('p', model.look);
    });
    board(({ children }) => h('div', children.cells.slice(0, 2).map(Frail)));
    expect(shown()).toBe('<div><!----><!----></div>');
    cell('a', 'well');
    await flush();
    expect(shown()).toBe('<div><p>well</p><!----></div>');
  });
});

describe('View.part', () => {
  it('reads by its own `self`, and the View around it is not drawn again', async () => {
    let draws = 0;
    board(({ children }) => {
      draws += 1;
      const [first] = children.cells;
      return h('div', [
        View.part((self) =>
          h('p', readChild(self, first, ({ model }) => model.look) ?? 'gone'),
        ),
      ]);
    });
    cell('a', 'x');
    await flush();
    expect(shown()).toBe('<div><p>x</p></div>');
    expect(draws).toBe(1);
  });

  it('reads nothing with a copy of `self`, and says so', () => {
    expect(() =>
      html(View.part((self) => h('p', String(isLive({ ...self }))))),
    ).toThrow('pass the `self` a View was handed as it is');
  });
});

describe('View.app', () => {
  it('gives what is drawn beside it the running app', async () => {
    const App = View.app(View.make(Board, ({ model }) => h('p', model.look)));
    show(
      h('div', [
        View.part((self) => {
          const { runtime } = App.readRuntime(self);
          return h(
            'output',
            runtime ? runtime.snapshot.root.model.look : 'off',
          );
        }),
        App(),
      ]),
    );
    await flush();
    expect(shown()).toBe('<div><output></output><p></p></div>');
  });
});
