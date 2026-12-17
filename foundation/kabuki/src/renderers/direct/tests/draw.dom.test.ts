import { Schema } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Actor } from '../../../core/index.ts';
import type { AnyActor } from '../../../core/index.ts';
import { Counter, Header, List, Row } from '../../tests/fixture/actors.ts';
import { View, children } from '../index.ts';
import type { ViewOf } from '../index.ts';

const mounted: Array<() => void> = [];

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
  document.body.replaceChildren();
});

const draw = <A extends AnyActor>(view: ViewOf<A>) => {
  const app = View.mount(document.body, view);
  mounted.push(app.unmount);
  return app;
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
