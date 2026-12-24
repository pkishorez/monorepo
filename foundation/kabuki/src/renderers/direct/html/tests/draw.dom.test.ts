import { Schema } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import type { AnyActor } from '../../../../core/index.ts';
import { placesOf, registry } from '../../../../shared/app/index.ts';
import type { Held } from '../../../../shared/app/index.ts';
import { Counter, Header, List, Row } from '../../../tests/fixture/actors.ts';
import { Drawn, Events, appOf, mountRoot } from '../view/index.ts';
import { View, readChild } from '../view/public.ts';
import type { ViewOf } from '../view/types.ts';

const mounted: Array<() => void> = [];

afterEach(() => {
  vi.unstubAllGlobals();
  for (const unmount of mounted.splice(0)) unmount();
  registry.clear();
  document.body.replaceChildren();
});

const draw = <A extends AnyActor>(view: ViewOf<A>) => {
  const app = mountRoot(document.body, appOf(view)());
  mounted.push(app.unmount);
  return app;
};

const catchErrors = () => {
  const errors: Array<unknown> = [];
  const queue = globalThis.queueMicrotask;
  vi.stubGlobal('queueMicrotask', (run: () => void) =>
    queue(() => {
      try {
        run();
      } catch (error) {
        errors.push(error);
      }
    }),
  );
  return errors;
};

const flush = () => new Promise((done) => setTimeout(done, 0));

const find = (selector: string) => document.querySelector(selector)!;
const click = (selector: string) =>
  (find(selector) as HTMLElement).dispatchEvent(
    new MouseEvent('click', { bubbles: true }),
  );

const RowView = View.make(Row, (h) =>
  h.li
    .class((s) => (s.props.selected ? 'on' : 'off'))
    .children(
      h.button.on('click', { _tag: 'Bumped' }).children(
        h.i.children((s) => s.model.text),
        (s) => s.model.bumps,
      ),
    ),
);
const HeaderView = View.make(Header, (h) =>
  h.h1.children((s) => s.model.clicks),
);
const titles = vi.fn();
const ListView = View.make(List, (h) =>
  h.main
    .attr('title', (s) => (titles(), s.model.title))
    .children(
      h.child((s) => s.children.header, HeaderView),
      h.ul.children(h.children((s) => s.children.rows, RowView)),
    ),
);
const rows = () => [...document.querySelectorAll('li')];
const texts = () => rows().map((row) => row.querySelector('i')!.textContent);

describe('a View drawn with no view library', () => {
  it('draws an app, and its Children after it changes', async () => {
    const { runtime } = draw(ListView);
    expect(find('h1').textContent).toBe('0');
    expect(texts()).toEqual(['a', 'b', 'c']);
    expect(rows().map((row) => row.className)).toEqual(['on', 'off', 'off']);
    runtime.root.send({ _tag: 'Selected', id: 'b' });
    runtime.root.send({ _tag: 'Retitled', title: 'Other' });
    await flush();
    expect(rows().map((row) => row.className)).toEqual(['off', 'on', 'off']);
    expect(find('main').getAttribute('title')).toBe('Other');
  });

  it('draws a burst of Messages once', async () => {
    const { runtime } = draw(ListView);
    titles.mockClear();
    for (const title of ['1', '2', '3'])
      runtime.root.send({ _tag: 'Retitled', title });
    expect(titles).not.toHaveBeenCalled();
    await flush();
    expect(titles).toHaveBeenCalledTimes(1);
  });

  it('Sends from the element an event came through, inner ones included', async () => {
    draw(ListView);
    click('li:nth-child(2) i');
    await flush();
    expect(rows().map((row) => row.textContent!.trim())).toEqual([
      'a0',
      'b1',
      'c0',
    ]);
  });

  it('keeps every row that stays, whatever order it is put in', async () => {
    const { runtime } = draw(ListView);
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const names = Array.from({ length: 12 }, (_, at) => `n${at}`);
    for (let turn = 0; turn < 200; turn++) {
      const was = new Map(rows().map((row, at) => [texts()[at], row]));
      const ids = names
        .filter(() => random() < 0.7)
        .map((id) => [random(), id] as const)
        .sort(([a], [b]) => (turn % 3 === 0 ? 0 : a - b))
        .map(([, id]) => id);
      runtime.root.send({ _tag: 'Arranged', ids });
      await Promise.resolve();
      await flush();
      expect(texts()).toEqual(ids);
      rows().forEach((row, at) => {
        const before = was.get(ids[at]!);
        if (before) expect(row).toBe(before);
      });
    }
  });

  it('swaps a template for another State, and the Children in it go on', async () => {
    const Note = Actor.define('Note', {
      state: { Reading: {}, Writing: { draft: Schema.String } },
      message: { Opened: {}, Typed: { draft: Schema.String }, Closed: {} },
    }).build({
      init: () => ({ state: { _tag: 'Reading' } }),
      children: { counter: Actor.child(Counter) },
      states: {
        Reading: {
          on: { Opened: () => ({ state: { _tag: 'Writing', draft: 'x' } }) },
        },
        Writing: {
          on: {
            Typed: ({ draft }) => ({ state: { _tag: 'Writing', draft } }),
            Closed: () => ({ state: { _tag: 'Reading' } }),
          },
        },
      },
    });
    const CounterView = View.make(Counter, (h) =>
      h.b.on('click', { _tag: 'Bumped' }).children((s) => s.model.count),
    );
    draw(
      View.make(Note, {
        Reading: (h) =>
          h.p
            .on('dblclick', { _tag: 'Opened' })
            .children(h.child((s) => s.children.counter, CounterView)),
        Writing: (h) =>
          h.form.children(
            h.input
              .value((s) => s.state.draft)
              .on('input', ({ value }) => ({ _tag: 'Typed', draft: value })),
            h.child((s) => s.children.counter, CounterView),
          ),
      }),
    );
    click('b');
    await flush();
    find('p').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await flush();
    expect(document.querySelector('p')).toBeNull();
    const input = find('input') as HTMLInputElement;
    expect(input.value).toBe('x');
    expect(find('b').textContent).toBe('1');
    click('b');
    await flush();
    expect(find('b').textContent).toBe('2');
    expect(find('input')).toBe(input);
  });

  it('draws nothing for what there is none of', () => {
    draw(
      View.make(Counter, (h) =>
        h.p
          .attr('hidden', () => false)
          .attr('title', () => undefined)
          .attr('data-on', () => true)
          .children(() => null),
      ),
    );
    expect(find('p').getAttributeNames()).toEqual(['data-on']);
    expect(find('p').textContent!.trim()).toBe('');
  });

  it('writes text as text, never as HTML', () => {
    draw(View.make(Counter, (h) => h.p.children(() => '<img src="x">')));
    expect(document.querySelector('img')).toBeNull();
    expect(find('p').textContent!.trim()).toBe('<img src="x">');
  });

  it('draws a list whole or not at all, and again after a row threw', async () => {
    const errors = catchErrors();
    let throws = true;
    const FragileView = View.make(Row, (h) =>
      h.li.children(
        h.i.children(({ model }) => {
          if (throws && model.text === 'e') throw new Error('no');
          return model.text;
        }),
      ),
    );
    const { runtime } = draw(
      View.make(List, (h) =>
        h.ul.children(h.children((s) => s.children.rows, FragileView)),
      ),
    );
    runtime.root.send({ _tag: 'Arranged', ids: ['c', 'd', 'a', 'e'] });
    await flush();
    expect(errors).toEqual([new Error('no')]);
    expect(texts()).toEqual(['a', 'b', 'c']);
    throws = false;
    runtime.root.send({ _tag: 'Arranged', ids: ['c', 'd', 'a', 'e', 'f'] });
    await flush();
    expect(texts()).toEqual(['c', 'd', 'a', 'e', 'f']);
  });

  it('draws another State once its template stops throwing', async () => {
    const errors = catchErrors();
    let throws = true;
    const Draft = Actor.define('Draft', {
      model: { name: Schema.String },
      state: { Editing: {}, Saving: {} },
      message: { Saved: {}, Renamed: {} },
    }).build({
      init: () => ({ model: { name: 'a' }, state: { _tag: 'Editing' } }),
      on: { Renamed: () => ({ model: { name: 'b' } }) },
      states: {
        Editing: { on: { Saved: () => ({ state: { _tag: 'Saving' } }) } },
        Saving: {},
      },
    });
    const { runtime } = draw(
      View.make(Draft, {
        Editing: (h) => h.p.children('editing'),
        Saving: (h) =>
          h.b.children(() => {
            if (throws) throw new Error('no');
            return 'saving';
          }),
      }),
    );
    runtime.root.send({ _tag: 'Saved' });
    await flush();
    expect(errors).toEqual([new Error('no')]);
    expect(document.body.innerHTML).toBe('<p>editing</p>');
    throws = false;
    runtime.root.send({ _tag: 'Renamed' });
    await flush();
    expect(document.body.innerHTML).toBe('<b>saving</b>');
  });

  it('puts a field back to what the Model says after an edit it did not take', async () => {
    const Short = Actor.define('Short', {
      model: { text: Schema.String },
      message: { Typed: { text: Schema.String } },
    }).build({
      init: () => ({ model: { text: 'abc' } }),
      on: {
        Typed: ({ text }, { model }) =>
          text.length > 3 ? { model } : { model: { text } },
      },
    });
    draw(
      View.make(Short, (h) =>
        h.input
          .value((s) => s.model.text)
          .on('input', ({ value }) => ({ _tag: 'Typed', text: value })),
      ),
    );
    const input = find('input') as HTMLInputElement;
    const type = async (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await flush();
    };
    await type('abcd');
    expect(input.value).toBe('abc');
    await type('ab');
    expect(input.value).toBe('ab');
  });

  it('picks the option a select is given, though its options are Children', () => {
    const OptionView = View.make(Row, (h) =>
      h.option.value((s) => s.model.text).children((s) => s.model.text),
    );
    draw(
      View.make(List, (h) =>
        h.select
          .value('b')
          .children(h.children((s) => s.children.rows, OptionView)),
      ),
    );
    expect((find('select') as HTMLSelectElement).value).toBe('b');
  });

  it('hears a press from the inside out, and only in the State it was drawn in', async () => {
    const heard: Array<string> = [];
    const Note = Actor.define('Note', {
      state: { Reading: {}, Writing: {} },
      message: { Opened: {} },
    }).build({
      init: () => ({ state: { _tag: 'Reading' } }),
      states: {
        Reading: { on: { Opened: () => ({ state: { _tag: 'Writing' } }) } },
        Writing: {},
      },
    });
    draw(
      View.make(Note, {
        Reading: (h) =>
          h.div
            .on('click', (_, s) => {
              heard.push('outer ' + s._tag);
              return undefined;
            })
            .children(
              h.b.on('click', (_, s) => {
                heard.push('inner ' + s._tag);
                return undefined;
              }),
              h.i.on('click', { _tag: 'Opened' }),
            ),
        Writing: (h) => h.p,
      }),
    );
    click('b');
    expect(heard).toEqual(['inner Reading', 'outer Reading']);
    click('i');
    click('b');
    expect(heard).toHaveLength(2);
  });

  it('keeps the pick of a select whose options change with it', async () => {
    const OptionView = View.make(Row, (h) =>
      h.option.value((s) => s.model.text + (s.props.selected ? '!' : '')),
    );
    draw(
      View.make(List, (h) =>
        h.div.children(
          h.b.on('click', { _tag: 'Selected', id: 'b' }),
          h.select
            .value((s) => s.model.selected + '!')
            .children(h.children((s) => s.children.rows, OptionView)),
        ),
      ),
    );
    const select = find('select') as HTMLSelectElement;
    expect(select.value).toBe('a!');
    click('b');
    await flush();
    expect(select.value).toBe('b!');
  });

  it('lets go of an Instance that stopped before it left the page', () => {
    const leave = vi.fn();
    const held = {
      stopped: false,
      state: { _tag: 'Live' },
      watch: () => {},
      unwatch: leave,
    };
    const view = View.make(Counter, (h) => h.p);
    const drawn = new Drawn(
      held as unknown as Held,
      view,
      new Events(document.body),
      true,
    );
    held.stopped = true;
    drawn.leave();
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('ends the app when its first draw throws', async () => {
    const broken = View.make(Counter, (h) =>
      h.p.children(() => {
        throw new Error('no');
      }),
    );
    expect(() => View.mount(document.body, broken)).toThrow('no');
    await flush();
    expect(registry.app('Counter')).toBeUndefined();
  });

  it('leaves the page and hears nothing once unmounted', async () => {
    const { unmount } = View.mount(document.body, ListView);
    unmount();
    expect(document.body.childNodes).toHaveLength(0);
    titles.mockClear();
    await flush();
    expect(titles).not.toHaveBeenCalled();
  });
});

it('prepares a row once and moves its whole fragment with its Instance', async () => {
  const prepared = vi.fn();
  const row = View.make(Row, (h) => {
    prepared();
    return h.fragment(
      h.i.children((s) => s.model.text),
      h.button.on('click', { _tag: 'Bumped' }).children((s) => s.model.bumps),
    );
  });
  const { runtime } = draw(
    View.make(List, (h) => h.children((s) => s.children.rows, row)),
  );
  const button = document.querySelectorAll('button')[1]!;
  button.click();
  await flush();
  runtime.root.send({ _tag: 'Arranged', ids: ['b', 'c', 'a'] });
  await flush();
  expect(document.body.textContent).toBe('b1c0a0');
  expect(find('button')).toBe(button);
  expect(prepared).toHaveBeenCalledTimes(1);
});

it('tracks a mounted fragment and disposes a portal and its ref', async () => {
  const target = document.body.appendChild(document.createElement('aside'));
  const leave = vi.fn();
  const view = View.make(Counter, (h) =>
    h.fragment(
      h.output.children((s) => s.model.count),
      h.when(
        (s) => !s.model.count,
        h.portal(
          () => target,
          h.button
            .ref((el) => {
              expect(el.isConnected).toBe(true);
              return leave;
            })
            .on('click', { _tag: 'Bumped' }),
        ),
      ),
    ),
  );
  const app = View.mount(document.body, view, { inspect: true });
  mounted.push(app.unmount);
  const instance = app.runtime.root;
  await flush();
  expect(placesOf(instance)).toHaveLength(1);
  click('aside button');
  await flush();
  expect(find('output').textContent).toBe('1');
  expect(target.childNodes).toHaveLength(0);
  expect(leave).toHaveBeenCalledOnce();
  app.unmount();
  expect(placesOf(instance)).toHaveLength(0);
});

it('respects composition and restores a controlled selection', async () => {
  draw(View.make(Counter, (h) => h.input.value('abcd')));
  const el = find('input') as HTMLInputElement;
  el.focus();
  el.dispatchEvent(new Event('compositionstart', { bubbles: true }));
  el.value = 'abxcd';
  el.setSelectionRange(2, 3, 'backward');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect(el.value).toBe('abxcd');
  el.dispatchEvent(new Event('compositionend', { bubbles: true }));
  await flush();
  expect(el.value).toBe('abcd');
  expect([el.selectionStart, el.selectionEnd, el.selectionDirection]).toEqual([
    2,
    3,
    'backward',
  ]);
});

it('restores a controlled radio group on a rejected edit', async () => {
  draw(
    View.make(Counter, (h) =>
      [true, false].map((checked) =>
        h.input.type('radio').attr('name', 'group').checked(checked),
      ),
    ),
  );
  const inputs = [...document.querySelectorAll('input')];
  inputs[1]!.click();
  await flush();
  expect(inputs.map((el) => el.checked)).toEqual([true, false]);
});

it('restores a select controlled by its options on a rejected edit', async () => {
  draw(
    View.make(Counter, (h) =>
      h.select.children(
        h.option.selected((s) => s.model.count > 0).children('First'),
        h.option.selected((s) => s.model.count === 0).children('Second'),
        h.option.selected(false).children('Third'),
      ),
    ),
  );
  const select = find('select') as HTMLSelectElement;
  for (const picked of [0, 2]) {
    select.selectedIndex = picked;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(select.selectedIndex).toBe(1);
  }
});

it('handles focus, stopped clicks, SVG branches and ARIA false', async () => {
  draw(
    View.make(Counter, (h) =>
      h.div.on('click', { _tag: 'Bumped' }).children(
        h.button.on('focus', { _tag: 'Bumped' }).on('click', ({ event }) => {
          event.stopPropagation();
          return undefined;
        }),
        h.svg.children(
          h.when((s) => s.model.count > 0, h.circle.attr('aria-hidden', false)),
        ),
        (s) => s.model.count,
      ),
    ),
  );
  find('button').dispatchEvent(new Event('focus'));
  click('button');
  await flush();
  expect(document.body.textContent).toBe('1');
  expect(find('circle').namespaceURI).toBe('http://www.w3.org/2000/svg');
  expect(find('circle').getAttribute('aria-hidden')).toBe('false');
});

it('leaves an event another listener on its host stopped', async () => {
  const stop = (event: Event) => event.stopPropagation();
  document.body.addEventListener('click', stop);
  mounted.push(() => document.body.removeEventListener('click', stop));
  draw(
    View.make(Counter, (h) =>
      h.button.on('click', { _tag: 'Bumped' }).children((s) => s.model.count),
    ),
  );
  click('button');
  await flush();
  expect(document.body.textContent).toBe('0');
});

it('retries the failed branch with the same Actor', async () => {
  let broken = true;
  const { runtime } = draw(
    View.make(Counter, (h) =>
      h.boundary(
        h.output.children((s) => {
          if (s.model.count && broken) throw new Error('broken');
          return s.model.count;
        }),
        (error, retry) =>
          h.button
            .on('click', () => {
              broken = false;
              retry();
              return undefined;
            })
            .children(String(error)),
      ),
    ),
  );
  runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(find('button').textContent).toContain('broken');
  click('button');
  await flush();
  expect(find('output').textContent).toBe('1');
});

it('uses the surrounding namespace for a Child drawn in SVG and HTML', () => {
  const row = View.make(Row, (h) => h.a.children((s) => s.model.text));
  draw(
    View.make(List, (h) =>
      h.svg.children(
        h.children((s) => s.children.rows, row),
        h.foreignObject.children(h.children((s) => s.children.rows, row)),
      ),
    ),
  );
  expect(find('svg > a').namespaceURI).toBe('http://www.w3.org/2000/svg');
  expect(find('foreignObject > a').namespaceURI).toBe(
    'http://www.w3.org/1999/xhtml',
  );
});

it('updates accessibility helpers and controlled options on the same nodes', async () => {
  const { runtime } = draw(
    View.make(Counter, (h) =>
      h.section
        .role('status')
        .aria('busy', (s) => s.model.count === 0)
        .children(
          h.select.children(
            h.option.selected((s) => s.model.count === 0).children('First'),
            h.option.selected((s) => s.model.count !== 0).children('Second'),
          ),
        ),
    ),
  );
  const section = find('section');
  const select = find('select') as HTMLSelectElement;
  expect(section.getAttribute('role')).toBe('status');
  expect(section.getAttribute('aria-busy')).toBe('true');
  expect(select.selectedIndex).toBe(0);
  runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(section.getAttribute('aria-busy')).toBe('false');
  expect(select.selectedIndex).toBe(1);
});

it('retires a conditional branch before evaluating bindings that no longer apply', async () => {
  const errors = catchErrors();
  const { runtime } = draw(
    View.make(Counter, (h) =>
      h.when(
        (s) => s.model.count === 0,
        h.p.children((s) => {
          if (s.model.count !== 0) throw new Error('inactive branch');
          return 'zero';
        }),
        h.p.children('positive'),
      ),
    ),
  );
  runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(find('p').textContent).toBe('positive');
  expect(errors).toEqual([]);
});

it('cancels deferred refs when the drawing goes away before the next microtask', async () => {
  const attach = vi.fn();
  const app = draw(View.make(Counter, (h) => h.button.ref(attach)));
  app.unmount();
  await flush();
  expect(attach).not.toHaveBeenCalled();
});

it('keeps cloned branches independent and drops empty branches with their refs', async () => {
  const gone = vi.fn();
  const row = View.make(Row, (h) =>
    h.li.children(
      h.when(
        (s) => !s.props.selected,
        h.button
          .ref(() => gone)
          .on('click', { _tag: 'Bumped' })
          .children(
            (s) => s.model.text,
            (s) => s.model.bumps,
          ),
      ),
    ),
  );
  const { runtime } = draw(
    View.make(List, (h) =>
      h.ul.children(h.children((s) => s.children.rows, row)),
    ),
  );
  await flush();
  const buttons = () =>
    Array.from(document.querySelectorAll('button'), (el) => el.textContent);
  expect(buttons()).toEqual(['b0', 'c0']);
  click('li:nth-child(2) button');
  await flush();
  expect(buttons()).toEqual(['b1', 'c0']);
  runtime.root.send({ _tag: 'Selected', id: 'b' });
  await flush();
  expect(gone).toHaveBeenCalledTimes(1);
  expect(buttons()).toEqual(['a0', 'c0']);
  runtime.root.send({ _tag: 'Selected', id: 'a' });
  await flush();
  expect(buttons()).toEqual(['b1', 'c0']);
  expect(gone).toHaveBeenCalledTimes(2);
});

it('prepares separate HTML and SVG instances of the same conditional content', () => {
  draw(
    View.make(Counter, (h) => {
      const link = h.a.children('go');
      return [
        h.div.children(h.when(() => true, link)),
        h.svg.children(h.when(() => true, link)),
      ];
    }),
  );
  expect(find('div > a').namespaceURI).toBe('http://www.w3.org/1999/xhtml');
  expect(find('svg > a').namespaceURI).toBe('http://www.w3.org/2000/svg');
});

it('updates only the text in a retained conditional element and releases the old branch', async () => {
  const gone = vi.fn();
  const { runtime } = draw(
    View.make(Counter, (h) =>
      h.when(
        (s) => s.model.count % 3 !== 2,
        h.div.children(
          'count ',
          h.span.children((s) => s.model.count),
        ),
        h.button
          .ref(() => gone)
          .on('click', { _tag: 'Bumped' })
          .children('next'),
      ),
    ),
  );
  const text = find('span').firstChild;
  runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(find('span').firstChild).toBe(text);
  expect(find('div').textContent).toBe('count 1');
  runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(text?.isConnected).toBe(false);
  click('button');
  await flush();
  expect(find('div').textContent).toBe('count 3');
  expect(gone).toHaveBeenCalledTimes(1);
});

it('tracks text even when the condition reads no fields and clears false values', async () => {
  const { runtime } = draw(
    View.make(Counter, (h) =>
      h.svg.children(
        h.when(
          () => true,
          h.text.children((s) => s.model.count % 2 === 0 && s.model.count),
        ),
      ),
    ),
  );
  const label = find('text');
  expect(label.namespaceURI).toBe('http://www.w3.org/2000/svg');
  expect(label.textContent).toBe('0');
  for (const expected of ['', '2']) {
    runtime.root.send({ _tag: 'Bumped' });
    await flush();
    expect(label.textContent).toBe(expected);
  }
});

it('retries a failed conditional text read inside the nearest boundary', async () => {
  let broken = true;
  const { runtime } = draw(
    View.make(Counter, (h) =>
      h.boundary(
        h.when(
          () => true,
          h.output.children((s) => {
            if (broken && s.model.count > 0) throw new Error('failed');
            return s.model.count;
          }),
        ),
        (_, retry) =>
          h.button.on('click', () => {
            broken = false;
            retry();
            return undefined;
          }),
      ),
    ),
  );
  runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(document.querySelector('output')).toBeNull();
  click('button');
  await flush();
  expect(find('output').textContent).toBe('1');
});

it('replaces a static branch with a fragment and removes every node on teardown', async () => {
  const app = draw(
    View.make(Counter, (h) =>
      h.when(
        (s) => s.model.count % 2 === 0,
        h.b.children('one'),
        h.fragment(h.i.children('two'), h.i.children('three')),
      ),
    ),
  );
  const first = find('b');
  app.runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(first.isConnected).toBe(false);
  expect(document.body.textContent).toBe('twothree');
  app.runtime.root.send({ _tag: 'Bumped' });
  await flush();
  expect(document.body.textContent).toBe('one');
  expect(find('b')).not.toBe(first);
  app.unmount();
  expect(document.body.childNodes).toHaveLength(0);
});

it('stops following a Child once the conditional text leaves', async () => {
  const select = vi.fn();
  const { runtime } = draw(
    View.make(List, (h) =>
      h.when(
        (s) => s.model.selected === 'a',
        h.output.children((s) =>
          readChild(s, s.children.header, (header) => {
            select();
            return header.model.clicks;
          }),
        ),
      ),
    ),
  );
  const header = runtime.root.children.header;
  header.send({ _tag: 'Clicked' });
  await flush();
  expect(find('output').textContent).toBe('1');
  runtime.root.send({ _tag: 'Selected', id: 'b' });
  await flush();
  select.mockClear();
  header.send({ _tag: 'Clicked' });
  await flush();
  expect(document.querySelector('output')).toBeNull();
  expect(select).not.toHaveBeenCalled();
  runtime.root.send({ _tag: 'Selected', id: 'a' });
  await flush();
  expect(find('output').textContent).toBe('2');
});

describe('Direct View lifetimes', () => {
  it('keeps the selected Child until it changes and releases each removed View once', async () => {
    const gone = vi.fn();
    const choice = View.make(Row, (h) =>
      h.button
        .ref(() => gone)
        .on('click', { _tag: 'Bumped' })
        .children(
          (s) => s.model.text,
          (s) => s.model.bumps,
        ),
    );
    const { runtime } = draw(
      View.make(List, (h) =>
        h.main.children(
          h.child(
            (s) => s.children.rows[s.model.ids.indexOf(s.model.selected)],
            choice,
          ),
        ),
      ),
    );
    await flush();
    const first = find('button');
    click('button');
    runtime.root.send({ _tag: 'Retitled', title: 'Other' });
    await flush();
    expect(find('button')).toBe(first);
    expect(first.textContent).toBe('a1');
    expect(gone).not.toHaveBeenCalled();
    const select = async (id: string) => {
      runtime.root.send({ _tag: 'Selected', id });
      await flush();
    };
    await select('b');
    expect(find('button').textContent).toBe('b0');
    expect(gone).toHaveBeenCalledTimes(1);
    await select('missing');
    expect(document.querySelector('button')).toBeNull();
    expect(gone).toHaveBeenCalledTimes(2);
    await select('a');
    expect(find('button')).not.toBe(first);
    expect(find('button').textContent).toBe('a1');
  });

  it('keeps a stable sender and the Model captured by each draw', async () => {
    const reads: Array<() => { count: number; send: unknown }> = [];
    const { runtime } = draw(
      View.make(Counter, (h) =>
        h.p.children((s) => {
          reads.push(() => ({ count: s.model.count, send: { ...s }.send }));
          return s.model.count;
        }),
      ),
    );
    runtime.root.send({ _tag: 'Bumped' });
    await flush();
    const first = reads[0]!();
    expect(first.count).toBe(0);
    expect(first.send).toBeTypeOf('function');
    expect(reads.at(-1)!()).toEqual({ count: 1, send: first.send });
    runtime.root.send({ _tag: 'Bumped' });
    await flush();
    expect(reads.at(-1)!()).toEqual({ count: 2, send: first.send });
  });

  it('tracks a Model first read after an update that skipped the View', async () => {
    const reads: Array<() => number> = [];
    const { runtime } = draw(
      View.make(Counter, (h) =>
        h.p.children((s) => {
          reads.push(() => s.model.count);
          return s._tag;
        }),
      ),
    );
    runtime.root.send({ _tag: 'Bumped' });
    await flush();
    expect(reads).toHaveLength(1);
    expect(reads[0]!()).toBe(1);
    runtime.root.send({ _tag: 'Bumped' });
    await flush();
    expect(reads).toHaveLength(2);
    expect(reads[0]!()).toBe(1);
    expect(reads[1]!()).toBe(2);
  });
});
