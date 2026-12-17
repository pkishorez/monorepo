import type { Module } from 'snabbdom';
import { describe, expect, it, vi } from 'vitest';
import { View, h } from '../public.ts';
import { Cell, boards, flush } from './board.ts';

const { all, arrange, board, cell, find, html, look } = boards();

const input = (field: HTMLInputElement, value: string) => {
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

describe('a listener', () => {
  it('is the one last drawn, though its `on` was kept between draws', async () => {
    const heard: Array<string> = [];
    const kept = { click: () => heard.push('kept') };
    board(({ model }) =>
      h(
        'button',
        {
          on:
            model.look === 'new'
              ? { click: () => heard.push('new') }
              : model.look === 'none'
                ? {}
                : kept,
        },
        model.look,
      ),
    );
    const click = () => find('button').click();
    click();
    look('same');
    await flush();
    click();
    look('new');
    await flush();
    click();
    look('none');
    await flush();
    click();
    expect(heard).toEqual(['kept', 'kept', 'new']);
  });

  it('stays on the root of a View its parent draws again, and is the latest drawn', async () => {
    const heard: Array<string> = [];
    const Loud = View.make(Cell, ({ model }) =>
      h('p', { on: { click: () => heard.push(model.look) } }, 'x'),
    );
    board(({ model, children }) =>
      h('div', [model.look, ...children.cells.map(Loud)]),
    );
    const first = find('p');
    for (const step of ['1', '2']) {
      look(step);
      await flush();
      first.click();
    }
    cell('a', 'changed');
    await flush();
    look('3');
    await flush();
    first.click();
    expect(heard).toEqual(['p', 'p', 'changed']);
    arrange('b');
    await flush();
    first.click();
    expect(heard).toHaveLength(3);
  });

  it('goes with the root a View changes, and the new root has its own', async () => {
    const heard: Array<string> = [];
    const Loud = View.make(Cell, ({ model }) =>
      h(model.look, { on: { click: () => heard.push(model.look) } }, 'x'),
    );
    board(({ model, children }) =>
      h('div', [model.look, ...children.cells.map(Loud)]),
    );
    const old = find('p');
    cell('a', 'em');
    await flush();
    look('x');
    await flush();
    find('em').click();
    old.click();
    expect(heard).toEqual(['em']);
  });
});

describe('a module of the app’s own', () => {
  it('is told of the elements a View draws, not of the View in its parent', async () => {
    const titled: Module = {
      update: (_, { elm, data }) => {
        if (elm instanceof HTMLElement)
          elm.title = String(data?.attrs?.['title'] ?? '');
      },
    };
    const Titled = View.make(Cell, ({ model }) =>
      h('p', { attrs: { title: model.look } }, 'x'),
    );
    board(
      ({ model, children }) =>
        h('div', [model.look, ...children.cells.map(Titled)]),
      { modules: [titled] },
    );
    look('x');
    await flush();
    expect(find('p').title).toBe('p');
    cell('a', 'new');
    await flush();
    expect(find('p').title).toBe('new');
  });
});

describe('a field', () => {
  it('shows what the Model holds, keeps its caret, and puts back what was refused', async () => {
    board(({ model, send }) =>
      h('input', {
        props: { value: model.look },
        on: {
          input: ({ target }: Event) => {
            const { value } = target as HTMLInputElement;
            if (!/\d/.test(value)) send({ _tag: 'Looked', look: value });
          },
        },
      }),
    );
    const field = find<HTMLInputElement>('input');
    field.focus();
    input(field, 'ab');
    field.setSelectionRange(1, 1);
    await flush();
    expect(field.value).toBe('ab');
    expect(field.selectionStart).toBe(1);
    input(field, 'ab1');
    await flush();
    expect(field.value).toBe('ab');
    expect(document.activeElement).toBe(field);
  });

  it('that no one listens to is left as typed', async () => {
    board(({ model }) =>
      h('label', [model.look, h('input', { props: { value: 'start' } })]),
    );
    const field = find<HTMLInputElement>('input');
    input(field, 'typed');
    await flush();
    expect(field.value).toBe('typed');
  });

  it('a checkbox and a radio refused go back too, the other radios with them', async () => {
    const refuse = { change: () => {} };
    const radio = (value: string) =>
      h('input', {
        attrs: { type: 'radio', name: 'r' },
        props: { value, checked: value === 'a' },
        on: refuse,
      });
    board(() =>
      h('form', [
        h('input.check', {
          attrs: { type: 'checkbox' },
          props: { checked: false },
          on: refuse,
        }),
        radio('a'),
        radio('b'),
      ]),
    );
    const [check, a, b] = all('input') as Array<HTMLInputElement>;
    check!.click();
    b!.click();
    await flush();
    expect([check, a, b].map((each) => each!.checked)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('a select picks its value though its options come after, or change with it', async () => {
    board(({ model }) =>
      h(
        'select',
        { props: { value: model.look || 'b' } },
        (model.look ? ['x', 'y', 'z'] : ['a', 'b']).map((value) =>
          h('option', { props: { value } }, value),
        ),
      ),
    );
    const field = find<HTMLSelectElement>('select');
    expect(field.value).toBe('b');
    look('y');
    await flush();
    expect(field.value).toBe('y');
  });

  it('keeps its focus and text as its View moves', async () => {
    const Field = View.make(Cell, ({ model }) =>
      h('input', { attrs: { name: model.name } }),
    );
    board(({ children }) => h('div', children.cells.map(Field)));
    const a = find<HTMLInputElement>('[name=a]');
    a.focus();
    a.value = 'typed';
    arrange('c', 'b', 'a');
    await flush();
    expect(all('input').at(-1)).toBe(a);
    expect(document.activeElement).toBe(a);
    expect(a.value).toBe('typed');
  });

  it('is all that is focused again: drawing with nothing focused lays out no page', async () => {
    board(({ model }) => h('p', model.look));
    (document.activeElement as HTMLElement).blur();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    look('y');
    await flush();
    expect(find('p').textContent).toBe('y');
    expect(focus).not.toHaveBeenCalled();
    focus.mockRestore();
  });
});

describe('the modules', () => {
  it('write class, style, props, attributes and data, and take away what is gone', async () => {
    board(({ model }) =>
      h(
        'p#id.base',
        model.look
          ? {
              class: { on: false, off: true },
              style: { color: 'blue' },
              attrs: { hidden: false },
            }
          : {
              class: { on: true, off: false },
              style: { color: 'red', '--gap': '1px' },
              attrs: { hidden: true, title: 't' },
              dataset: { longName: 'x' },
            },
      ),
    );
    const p = find('p');
    expect(p.className).toBe('base on');
    expect(p.style.color).toBe('red');
    expect(p.style.getPropertyValue('--gap')).toBe('1px');
    expect(p.dataset['longName']).toBe('x');
    expect(p.hidden).toBe(true);
    look('x');
    await flush();
    expect(p.className).toBe('base off');
    expect(p.style.color).toBe('blue');
    expect(p.style.getPropertyValue('--gap')).toBe('');
    expect(p.dataset['longName']).toBeUndefined();
    expect(p.getAttributeNames().sort()).toEqual(['class', 'id', 'style']);
  });

  it('leave at once when `remove` styles start no transition', async () => {
    const Leaving = View.make(Cell, () =>
      h('p', { style: { opacity: '1', remove: { opacity: '0' } } }),
    );
    board(({ children }) => h('div', children.cells.map(Leaving)));
    arrange('a');
    await flush();
    expect(all('p')).toHaveLength(1);
  });

  it('wait for the transitions `remove` styles start', async () => {
    let finish = () => {};
    const finished = new Promise<void>((done) => {
      finish = done;
    });
    class Moving {
      readonly finished = finished;
    }
    vi.stubGlobal('CSSTransition', Moving);
    const Leaving = View.make(Cell, () =>
      h('p', { style: { opacity: '1', remove: { opacity: '0' } } }),
    );
    board(({ children }) => h('div', children.cells.map(Leaving)));
    const p = all('p')[2] as HTMLElement;
    p.getAnimations = () => [new Moving() as never];
    arrange('a', 'b');
    await flush();
    expect(p.isConnected).toBe(true);
    expect(p.style.opacity).toBe('0');
    finish();
    await flush();
    expect(p.isConnected).toBe(false);
  });

  it("run the app's own after them", async () => {
    const own: Module = {
      create: (_, { elm, data }) => {
        (elm as HTMLElement).title =
          `${String(data?.['tip'])} ${(elm as HTMLElement).className}`;
      },
    };
    board(() => h('p', { tip: 'own', class: { a: true } }), { modules: [own] });
    expect(find('p').title).toBe('own a');
  });

  it('draw SVG in its namespace, Views inside it too', async () => {
    const Dot = View.make(Cell, ({ model }) =>
      h(model.look === 'p' ? 'circle' : 'rect'),
    );
    board(({ children }) =>
      h('svg', [h('g', children.cells.slice(0, 1).map(Dot))]),
    );
    expect(find('circle').namespaceURI).toBe('http://www.w3.org/2000/svg');
    cell('a', 'rect');
    await flush();
    expect(find('rect').namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(html()).toContain('<g><rect></rect></g>');
  });
});
