import type { VNode } from 'snabbdom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { View, h, html, hydrate, isLive } from '../public.ts';
import type { Mounted, Self } from '../types.ts';
import { flush } from './board.ts';

let host: HTMLElement;
let mounted: Mounted | undefined;
let warned: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  host.remove();
  vi.restoreAllMocks();
});

const takeOver = (served: string, node: VNode) => {
  host.innerHTML = served;
  const before = [...host.querySelectorAll('*')];
  mounted = hydrate(host, node);
  return () =>
    [...host.querySelectorAll('*')].every((each, at) => each === before[at]);
};

const page = (draw: () => VNode) => {
  const node = draw();
  return [html(node), draw()] as const;
};

describe('hydrate', () => {
  it('keeps every node: texts side by side, empty text, comments, styles and fields', () => {
    const [served, node] = page(() =>
      h('main#m.a', { class: { b: true }, style: { color: 'red' } }, [
        'one ',
        'two',
        '',
        View.part(() => null),
        h('p', ['x', View.part(() => 'y'), 'z']),
        h('input', { props: { value: 'v' }, attrs: { disabled: true } }),
        h('select', { props: { value: 'b' } }, [
          h('option', { props: { value: 'a' } }),
          h('option', { props: { value: 'b' } }),
        ]),
        h('textarea', { props: { value: 'text' } }),
        h('div', { props: { innerHTML: '<b>raw</b>' } }),
        h('svg', { attrs: { viewBox: '0 0 1 1' } }, [h('path')]),
      ]),
    );
    const kept = takeOver(served, node);
    expect(kept()).toBe(true);
    expect(warned).not.toHaveBeenCalled();
    expect(host.querySelector('main')!.textContent).toBe('one twoxyztextraw');
    expect(host.querySelector('select')!.value).toBe('b');
    expect(host.querySelector('b')).not.toBeNull();
  });

  it('hears clicks, runs `insert`, and draws on from the nodes it took', async () => {
    let redraw = () => {};
    let clicks = 0;
    const insert = vi.fn();
    const Button = (self: Self) => {
      void self;
      return h(
        'button',
        { hook: { insert }, on: { click: () => void (clicks += 1) } },
        `clicked ${clicks}`,
      );
    };
    const node = () => h('div', [View.part(Button)]);
    takeOver(html(node()), node());
    const button = host.querySelector('button')!;
    expect(insert).toHaveBeenCalledOnce();
    button.click();
    redraw = () =>
      mounted!.redraw(h('div', [View.part((self) => Button(self))]));
    redraw();
    expect(host.textContent).toBe('clicked 1');
    await flush();
  });

  it('draws again only inside the element that differs, and warns once', () => {
    const served =
      '<main><p>same</p><section><b>old</b></section><ul><li>1</li></ul></main>';
    takeOver(
      served,
      h('main', [
        h('p', 'same'),
        h('section', [h('i', 'new'), View.part(() => h('u', 'part'))]),
        h('ul', [h('li', '1'), h('li', '2')]),
      ]),
    );
    const p = host.querySelector('p');
    expect(host.innerHTML).toBe(
      '<main><p>same</p><section><i>new</i><u>part</u></section><ul><li>1</li><li>2</li></ul></main>',
    );
    expect(warned).toHaveBeenCalledOnce();
    expect(host.querySelector('p')).toBe(p);
  });

  it('puts right a text and an attribute that differ, and takes away one too many', () => {
    const kept = takeOver(
      '<p title="old" lang="en">old</p>',
      h('p', { attrs: { title: 'new' } }, 'new'),
    );
    expect(host.innerHTML).toBe('<p title="new">new</p>');
    expect(kept()).toBe(true);
  });

  it('draws an empty page, or another root, whole', () => {
    takeOver('', h('p', 'x'));
    expect(host.innerHTML).toBe('<p>x</p>');
    mounted!.unmount();
    takeOver(
      '<div>shell</div>',
      View.part(() => h('p', 'y')),
    );
    expect(host.innerHTML).toBe('<p>y</p>');
  });

  it('reads as on a server while it takes over, then as it is', async () => {
    const seen: Array<boolean> = [];
    const node = () =>
      View.part((self) => {
        seen.push(isLive(self));
        return h('p', String(isLive(self)));
      });
    const served = html(node());
    expect(served).toBe('<p>false</p>');
    const kept = takeOver(served, node());
    await flush();
    expect(seen).toEqual([false, false, true]);
    expect(host.innerHTML).toBe('<p>true</p>');
    expect(kept()).toBe(true);
    expect(warned).not.toHaveBeenCalled();
  });
});
