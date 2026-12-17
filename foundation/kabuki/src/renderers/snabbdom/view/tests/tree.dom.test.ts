import { describe, expect, it, vi } from 'vitest';
import { thunk } from 'snabbdom/build/thunk.js';
import { View, h, readChildren } from '../public.ts';
import { Cell, boards, flush } from './board.ts';

const { all, arrange, board, cell, find, html, look, show } = boards();

const CellView = View.make(Cell, ({ model }) =>
  h(model.look, `${model.name}${model.look}`),
);

describe('a View that changes its root', () => {
  it('changes its tag where it stands, and its parent still finds it', async () => {
    board(({ model, children }) =>
      h('div', [h('i', model.look), ...children.cells.map(CellView)]),
    );
    cell('b', 'em');
    await flush();
    expect(html()).toBe('<div><i></i><p>ap</p><em>bem</em><p>cp</p></div>');
    const b = find('em');
    look('x');
    arrange('c', 'b');
    await flush();
    expect(html()).toBe('<div><i>x</i><p>cp</p><em>bem</em></div>');
    expect(find('em')).toBe(b);
    arrange('a');
    await flush();
    expect(html()).toBe('<div><i>x</i><p>ap</p></div>');
  });

  it('draws nothing, text or an element, and takes its place again', async () => {
    const Bare = View.make(Cell, ({ model }) =>
      model.look === 'none'
        ? null
        : model.look === 'text'
          ? `${model.name} as text`
          : h('p', model.name),
    );
    board(({ children }) => h('div', children.cells.map(Bare)));
    cell('b', 'none');
    await flush();
    expect(html()).toBe('<div><p>a</p><!----><p>c</p></div>');
    cell('b', 'text');
    cell('a', 'none');
    await flush();
    expect(html()).toBe('<div><!---->b as text<p>c</p></div>');
    arrange('b', 'a', 'c');
    cell('b', 'p');
    await flush();
    expect(html()).toBe('<div><p>b</p><!----><p>c</p></div>');
  });

  it('that is in the same batch as its parent, and moved by it', async () => {
    board(({ model, children }) =>
      h(model.look || 'div', children.cells.map(CellView)),
    );
    const c = all('p')[2];
    cell('a', 'em');
    look('section');
    arrange('c', 'a');
    await flush();
    expect(html()).toBe('<section><p>cp</p><em>aem</em></section>');
    expect(find('p')).not.toBe(c);
    const moved = find('em');
    arrange('a', 'b', 'c');
    cell('c', 'b');
    await flush();
    expect(html()).toBe('<section><em>aem</em><p>bp</p><b>cb</b></section>');
    expect(find('em')).toBe(moved);
  });
});

describe('a View whose root is a View', () => {
  it('shares its element, and each changes it alone', async () => {
    board(({ model, children }) =>
      model.look === 'plain' ? h('hr') : CellView(children.cells[0]!),
    );
    expect(html()).toBe('<p>ap</p>');
    cell('a', 'em');
    await flush();
    expect(html()).toBe('<em>aem</em>');
    const before = find('em');
    look('y');
    await flush();
    expect(find('em')).toBe(before);
    arrange('b', 'c');
    await flush();
    expect(html()).toBe('<p>bp</p>');
    look('plain');
    await flush();
    expect(html()).toBe('<hr>');
    look('');
    await flush();
    expect(html()).toBe('<p>bp</p>');
    cell('b', 'b');
    await flush();
    expect(html()).toBe('<b>bb</b>');
  });

  it('keeps its place among its siblings, however deep', async () => {
    const deep = (instance: Parameters<typeof CellView>[0]) =>
      View.part(() => View.part(() => CellView(instance)));
    const wraps = new Map<string, ReturnType<typeof deep>>();
    board(({ children }) =>
      h(
        'div',
        children.cells.map((each) => {
          const kept = wraps.get(each.path) ?? deep(each);
          wraps.set(each.path, kept);
          return h('section', { key: each.path }, [kept]);
        }),
      ),
    );
    cell('a', 'em');
    await flush();
    arrange('c', 'a');
    await flush();
    expect(html()).toBe(
      '<div><section><p>cp</p></section><section><em>aem</em></section></div>',
    );
    cell('a', 'b');
    await flush();
    expect(all('section')[1]!.innerHTML).toBe('<b>ab</b>');
  });

  it('swapped for another View at the same place is drawn fresh', async () => {
    const Other = View.make(Cell, ({ model }) => h('p', `other ${model.name}`));
    board(({ model, children }) =>
      h('div', [(model.look ? Other : CellView)(children.cells[0]!)]),
    );
    const before = find('p');
    look('other');
    await flush();
    expect(html()).toBe('<div><p>other a</p></div>');
    expect(find('p')).not.toBe(before);
  });
});

describe('a burst of Messages', () => {
  it('draws each View once, parents first, and none that its parent took away', async () => {
    const order: Array<string> = [];
    const Loud = View.make(Cell, ({ model }) => {
      order.push(model.name);
      return h('p', model.look);
    });
    board(({ model, children }) => {
      order.push('board');
      return h('div', [model.look, ...children.cells.map(Loud)]);
    });
    order.length = 0;
    cell('a', '1');
    cell('b', '1');
    look('1');
    cell('a', '2');
    look('2');
    arrange('a', 'c');
    expect(order).toEqual([]);
    await Promise.resolve();
    expect(order).toEqual(['board', 'a']);
    expect(html()).toBe('<div>2<p>2</p><p>p</p></div>');
  });

  it('that ends where it began draws nothing a selector picks', async () => {
    let draws = 0;
    board(({ children }) =>
      h('div', [
        View.part((self) => {
          draws += 1;
          const looks = readChildren(
            self,
            children.cells,
            ({ model }) => model.look === 'em',
          );
          return h('p', looks.join());
        }),
      ]),
    );
    cell('a', 'b');
    await flush();
    expect(draws).toBe(1);
    cell('a', 'em');
    await flush();
    expect(draws).toBe(2);
    expect(html()).toBe('<div><p>true,false,false</p></div>');
  });
});

describe('what a View may draw', () => {
  it('is one root: several throw, and say what to do', () => {
    const several = View.part(() => [h('p'), h('p')] as never);
    vi.stubGlobal('reportError', (error: Error) => {
      expect(error.message).toContain('put several in one element');
    });
    expect.assertions(2);
    show(several);
    expect(html()).toBe('<!---->');
  });

  it('may be kept and drawn again, in one place or in two', async () => {
    const still = h('p', [h('b', 'still')]);
    const part = View.part(() => h('i', 'part'));
    board(({ model }) =>
      h('div', [still, model.look, part, ...(model.look ? [still, part] : [])]),
    );
    const [first] = all('p');
    look('x');
    await flush();
    expect(html()).toBe(
      '<div><p><b>still</b></p>x<i>part</i><p><b>still</b></p><i>part</i></div>',
    );
    expect(all('p')[0]).toBe(first);
    look('');
    await flush();
    expect(html()).toBe('<div><p><b>still</b></p><i>part</i></div>');
  });

  it('may be one part drawn twice at once, each with its own life', async () => {
    let held = 0;
    const part = View.part(() => h('i', String((held += 1))));
    board(() => h('div', [part, part]));
    await flush();
    expect(html()).toBe('<div><i>1</i><i>2</i></div>');
  });

  it('is no View inside a thunk, which hides it from Kabuki', () => {
    const told = vi.fn();
    vi.stubGlobal('reportError', told);
    expect(() =>
      show(h('div', [thunk('p', () => h('p', [View.part(() => 'x')]), [])])),
    ).toThrow('never inside a `thunk`');
  });
});

describe('unmount', () => {
  it('takes the tree away and follows nothing more', async () => {
    let draws = 0;
    const mounted = board(({ model }) => {
      draws += 1;
      return h('p', model.look);
    });
    mounted.unmount();
    expect(html()).toBe('');
    look('late');
    await flush();
    expect(draws).toBe(1);
  });

  it('runs the hooks of every element once, and each `remove` before it leaves', async () => {
    const heard: Array<string> = [];
    let gone = () => {};
    const hook = {
      insert: () => heard.push('insert'),
      destroy: () => heard.push('destroy'),
      remove: (_node: unknown, removed: () => void) => {
        heard.push('remove');
        gone = removed;
      },
    };
    const Hooked = View.make(Cell, ({ model }) => h('p', { hook }, model.look));
    board(({ children }) => h('div', children.cells.slice(0, 1).map(Hooked)));
    expect(heard).toEqual(['insert']);
    cell('a', 'x');
    await flush();
    expect(heard).toEqual(['insert']);
    arrange();
    await flush();
    expect(heard).toEqual(['insert', 'destroy', 'remove']);
    expect(html()).toBe('<div><p>x</p></div>');
    gone();
    expect(html()).toBe('<div></div>');
  });
});
