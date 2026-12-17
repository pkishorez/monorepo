import { Schema } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Actor } from '../../../core/index.ts';
import type { AnyActor } from '../../../core/index.ts';
import { registry } from '../../../shared/app/index.ts';
import type { Held } from '../../../shared/app/index.ts';
import { Counter, Header, List, Row } from '../../tests/fixture/actors.ts';
import { Drawn } from '../draw.ts';
import { View, children } from '../index.ts';
import type { ViewOf } from '../index.ts';

const mounted: Array<() => void> = [];

afterEach(() => {
  vi.unstubAllGlobals();
  for (const unmount of mounted.splice(0)) unmount();
  registry.clear();
  document.body.replaceChildren();
});

const draw = <A extends AnyActor>(view: ViewOf<A>) => {
  const app = View.mount(document.body, view);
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

const RowView = View.make(
  Row,
  (html) => html`
    <li class=${({ props }) => (props.selected ? 'on' : 'off')}>
      <button @click=${({ send }) => send({ _tag: 'Bumped' })}>
        <i>${({ model }) => model.text}</i>${({ model }) => model.bumps}
      </button>
    </li>
  `,
);

const HeaderView = View.make(
  Header,
  (html) => html`<h1>${({ model }) => model.clicks}</h1>`,
);

const titles = vi.fn();

const ListView = View.make(
  List,
  (html) => html`
    <main title=${({ model }) => (titles(), model.title)}>
      ${children((self) => self.children.header, HeaderView)}
      <ul>
        ${children((self) => self.children.rows, RowView)}
      </ul>
    </main>
  `,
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
    const CounterView = View.make(
      Counter,
      (html) =>
        html`<b @click=${({ send }) => send({ _tag: 'Bumped' })}
          >${({ model }) => model.count}</b
        >`,
    );
    draw(
      View.make(Note, {
        Reading: (html) =>
          html`<p @dblclick=${({ send }) => send({ _tag: 'Opened' })}>
            ${children((self) => self.children.counter, CounterView)}
          </p>`,
        Writing: (html) =>
          html`<form>
            <input
              .value=${({ state }) => state.draft}
              @input=${({ send }, { target }) =>
                send({ _tag: 'Typed', draft: target.value })}
            />
            ${children((self) => self.children.counter, CounterView)}
          </form>`,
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
      View.make(
        Counter,
        (html) =>
          html`<p
            hidden=${() => false}
            title=${() => undefined}
            data-on=${() => true}
          >
            ${() => null}
          </p>`,
      ),
    );
    expect(find('p').getAttributeNames()).toEqual(['data-on']);
    expect(find('p').textContent!.trim()).toBe('');
  });

  it('writes text as text, never as HTML', () => {
    draw(View.make(Counter, (html) => html`<p>${() => '<img src="x">'}</p>`));
    expect(document.querySelector('img')).toBeNull();
    expect(find('p').textContent!.trim()).toBe('<img src="x">');
  });

  it('draws a list whole or not at all, and again after a row threw', async () => {
    const errors = catchErrors();
    let throws = true;
    const FragileView = View.make(
      Row,
      (html) =>
        html`<li>
          <i
            >${({ model }) => {
              if (throws && model.text === 'e') throw new Error('no');
              return model.text;
            }}</i
          >
        </li>`,
    );
    const { runtime } = draw(
      View.make(
        List,
        (html) =>
          html`<ul>
            ${children((self) => self.children.rows, FragileView)}
          </ul>`,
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
        Editing: (html) => html`<p>editing</p>`,
        Saving: (html) =>
          html`<b
            >${() => {
              if (throws) throw new Error('no');
              return 'saving';
            }}</b
          >`,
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
      View.make(
        Short,
        (html) =>
          html`<input
            .value=${({ model }) => model.text}
            @input=${({ send }, { target }) =>
              send({ _tag: 'Typed', text: target.value })}
          />`,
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
    const OptionView = View.make(
      Row,
      (html) =>
        html`<option value=${({ model }) => model.text}>
          ${({ model }) => model.text}
        </option>`,
    );
    draw(
      View.make(
        List,
        (html) =>
          html`<select .value=${() => 'b'}>
            ${children((self) => self.children.rows, OptionView)}
          </select>`,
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
        Reading: (html) =>
          html`<div @click=${({ _tag }) => heard.push(`outer ${_tag}`)}>
            <b @click=${({ _tag }) => heard.push(`inner ${_tag}`)}></b>
            <i @click=${({ send }) => send({ _tag: 'Opened' })}></i>
          </div>`,
        Writing: (html) => html`<p></p>`,
      }),
    );
    click('b');
    expect(heard).toEqual(['inner Reading', 'outer Reading']);
    click('i');
    click('b');
    expect(heard).toHaveLength(2);
  });

  it('keeps the pick of a select whose options change with it', async () => {
    const OptionView = View.make(
      Row,
      (html) =>
        html`<option
          value=${({ model, props }) =>
            `${model.text}${props.selected ? '!' : ''}`}
        ></option>`,
    );
    draw(
      View.make(
        List,
        (html) =>
          html`<div>
            <b @click=${({ send }) => send({ _tag: 'Selected', id: 'b' })}></b>
            <select .value=${({ model }) => `${model.selected}!`}>
              ${children((self) => self.children.rows, OptionView)}
            </select>
          </div>`,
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
      subscribe: () => leave,
    };
    const view = View.make(Counter, (html) => html`<p></p>`);
    const drawn = new Drawn(held as unknown as Held, view);
    held.stopped = true;
    drawn.leave();
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('ends the app when its first draw throws', async () => {
    const broken = View.make(
      Counter,
      (html) =>
        html`<p>
          ${() => {
            throw new Error('no');
          }}
        </p>`,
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

describe('a template it cannot draw is refused', () => {
  const CounterView = View.make(
    Counter,
    (html) => html`<b>${({ model }) => model.count}</b>`,
  );
  it.each([
    ['two elements', (html) => html`<i></i><b></b>`, 'is one element'],
    [
      'part of an attribute',
      (html) => html`<i class="a ${() => 'b'}"></i>`,
      'the whole value of an attribute',
    ],
    [
      'an event it does not know',
      (html) => html`<i @scroll=${() => {}}></i>`,
      'cannot listen for "scroll"',
    ],
    [
      'a listener after Children',
      (html) =>
        html`<p>
          ${children(() => [], CounterView)}<i @click=${() => {}}></i>
        </p>`,
      'cannot listen after Children',
    ],
  ] as ReadonlyArray<
    [string, Parameters<typeof View.make<typeof Counter>>[1], string]
  >)('%s', (_, template, why) => {
    expect(() => draw(View.make(Counter, template))).toThrow(why);
  });
});
