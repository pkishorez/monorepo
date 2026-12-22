import { describe, expect, it, vi } from 'vitest';
import { Runtime, Snapshot } from '../../../core/index.ts';
import type { AnyLazyView } from '../../../shared/app/index.ts';
import { Greeting, Lamp, List, Page } from '../fixture/actors.ts';
import { drawn, forgetDraws } from '../fixture/seen.ts';
import type { BrowserRenderer, RendererUnderTest } from '../renderer.ts';
import { stageOf, textOf } from '../stage.ts';

const LIST = 'List';
const HEADER = 'List/header';
const row = (key: string) => `List/rows[${key}]`;

export const viewSuite = <Node>(
  renderer: BrowserRenderer<Node> | RendererUnderTest<Node>,
) => {
  const { views, app, kabuki, flush } = renderer;
  const stage = stageOf(renderer);

  describe('a View', () => {
    it('is drawn once for each Instance on mount', async () => {
      await stage.show(app(views.list)());
      expect(drawn()).toEqual({
        [LIST]: 1,
        [HEADER]: 1,
        [row('a')]: 1,
        [row('b')]: 1,
        [row('c')]: 1,
      });
      expect(stage.text()).toBe('List0a:0b:0c:0');
    });

    it('is drawn again only for its own Instance', async () => {
      await stage.show(app(views.list)());
      forgetDraws();
      await stage.send(row('b'), { _tag: 'Bumped' });
      expect(drawn()).toEqual({ [row('b')]: 1 });
      forgetDraws();
      await stage.send(LIST, { _tag: 'Retitled', title: 'Renamed' });
      expect(drawn()).toEqual({ [LIST]: 1 });
      expect(stage.text()).toBe('Renamed0a:0b:1c:0');
    });

    it('is drawn again only for what it read of its Instance', async () => {
      await stage.show(app(views.holding)());
      forgetDraws();
      await stage.send(LIST, { _tag: 'Retitled', title: 'Renamed' });
      expect(drawn()).toEqual({});
      await stage.send(LIST, { _tag: 'Arranged', ids: ['a', 'b', 'c', 'n'] });
      expect(drawn()).toEqual({ [LIST]: 1, [row('n')]: 1 });
    });

    it('is drawn again when its Props change', async () => {
      await stage.show(app(views.list)());
      forgetDraws();
      await stage.send(LIST, { _tag: 'Selected', id: 'b' });
      expect(drawn()).toEqual({ [LIST]: 1, [row('a')]: 1, [row('b')]: 1 });
      expect(
        stage.all('li').map((each) => each.getAttribute('data-selected')),
      ).toEqual(['false', 'true', 'false']);
    });

    it('keeps the DOM of each keyed Child as they are reordered, added and removed', async () => {
      await stage.show(app(views.list)());
      const [a, b, c] = stage.all('li');
      forgetDraws();
      await stage.send(LIST, { _tag: 'Arranged', ids: ['c', 'n', 'a'] });
      expect(drawn()).toEqual({ [LIST]: 1, [row('n')]: 1 });
      const after = stage.all('li');
      expect(after.map((each) => each.textContent)).toEqual([
        'c:0',
        'n:0',
        'a:0',
      ]);
      expect(after[0]).toBe(c);
      expect(after[2]).toBe(a);
      expect(b!.isConnected).toBe(false);
    });

    it('keeps the DOM across a Transition', async () => {
      await stage.show(app(views.editor)());
      const input = stage.find<HTMLInputElement>('input');
      await stage.send('Editor', { _tag: 'Typed', text: 'hi' });
      expect(stage.text()).toContain('editing');
      await stage.send('Editor', { _tag: 'Saved' });
      expect(stage.text()).toContain('saving since');
      expect(stage.find('input')).toBe(input);
      expect(input.value).toBe('hi');
    });

    it('is drawn fresh for a Child made again under the same Path', async () => {
      const runtime = Runtime.make(Lamp);
      await stage.show(kabuki(runtime, views.lamp));
      await flush(() => runtime.root.children.shade!.send({ _tag: 'Clicked' }));
      const before = stage.find('h1');
      expect(before.textContent).toBe('1');
      await flush(() => runtime.root.send({ _tag: 'Toggled' }));
      expect(stage.all('h1')).toEqual([]);
      await flush(() => runtime.root.send({ _tag: 'Toggled' }));
      expect(stage.find('h1')).not.toBe(before);
      expect(stage.text()).toBe('0');
      await runtime.dispose();
    });

    it('draws each data entry as its status and value, and a value set with the Message that asked for it in one draw', async () => {
      const runtime = Runtime.make(Greeting);
      await stage.show(kabuki(runtime, views.greeting));
      expect(stage.text()).toBe('ready:hello a');
      forgetDraws();
      await flush(() => runtime.root.send({ _tag: 'Named', name: 'b' }));
      expect(stage.text()).toBe('ready:hello b');
      expect(drawn()).toEqual({ Greeting: 1 });
      await flush(() => runtime.root.send({ _tag: 'Named', name: 'slow' }));
      expect(stage.text()).toBe('changing:hello b');
      await runtime.dispose();
    });
  });

  describe('a stopped Instance', () => {
    it('is gone from a View that draws its Children as they are', async () => {
      await stage.show(app(views.list)());
      await stage.send(LIST, { _tag: 'Arranged', ids: ['a', 'c'] });
      expect(stage.text()).toBe('List0a:0c:0');
    });

    it('keeps drawing its last data while its View is still drawn, and drops a Send', async () => {
      await stage.show(app(views.holding)());
      await stage.send(row('b'), { _tag: 'Bumped' });
      await stage.send(LIST, { _tag: 'Arranged', ids: ['a', 'c'] });
      expect(stage.text()).toBe('a:0b:1c:0');
      await stage.send(row('b'), { _tag: 'Bumped' });
      expect(stage.text()).toBe('a:0b:1c:0');
    });

    it('keeps what its View read of its Children', async () => {
      await stage.show(app(views.shelf)());
      expect(stage.text()).toBe('List 0 abc');
      await stage.send('Shelf', { _tag: 'Dropped' });
      await stage.send('Shelf', { _tag: 'Ticked' });
      expect(stage.text()).toBe('List 0 abc');
    });
  });

  describe('a View reading its Children', () => {
    it('is drawn again when any of them changes', async () => {
      const runtime = Runtime.make(List);
      await stage.show(kabuki(runtime, views.summing));
      expect(stage.text()).toBe('bumps:0');
      const bump = (at: number) =>
        flush(() => runtime.root.children.rows[at]!.send({ _tag: 'Bumped' }));
      await bump(1);
      await bump(2);
      expect(stage.text()).toBe('bumps:2');
      await flush(() =>
        runtime.root.send({ _tag: 'Arranged', ids: ['a', 'b'] }),
      );
      expect(stage.text()).toBe('bumps:1');
      await runtime.dispose();
    });

    it('given a selector, is drawn again only when what it picks changes', async () => {
      const runtime = Runtime.make(List);
      await stage.show(kabuki(runtime, views.picking));
      expect(stage.text()).toBe('busy:false true,false,false');
      forgetDraws();
      const click = () =>
        flush(() => runtime.root.children.header.send({ _tag: 'Clicked' }));
      await click();
      await flush(() =>
        runtime.root.children.rows[0]!.send({ _tag: 'Bumped' }),
      );
      expect(drawn()).toEqual({});
      await click();
      expect(stage.text()).toBe('busy:true true,false,false');
      expect(drawn()).toEqual({ List: 1 });
      await runtime.dispose();
    });

    it('reads a Child its live parent stopped as gone', async () => {
      await stage.show(app(views.shelf)());
      await stage.send('Shelf/lists[x]', { _tag: 'Arranged', ids: ['a', 'c'] });
      expect(stage.text()).toBe('List 0 ac');
    });
  });

  describe('a Runtime or a Snapshot, drawn', () => {
    it('draws a Runtime as it runs, and drops a Send once it stops', async () => {
      const lamp = Runtime.make(Lamp);
      await stage.show(kabuki(lamp, views.lamp));
      const { shade } = lamp.root.children;
      await flush(() => shade!.send({ _tag: 'Clicked' }));
      expect(stage.text()).toBe('1');
      await flush(() => lamp.dispose());
      await flush(() => shade!.send({ _tag: 'Clicked' }));
      expect(stage.text()).toBe('1');
    });

    it('draws a Snapshot as it is, before any read, and drops a Send', async () => {
      await stage.show(kabuki(Snapshot.init(Greeting), views.greeting));
      expect(stage.text()).toBe('initial:null');
      await stage.send('Greeting', { _tag: 'Named', name: 'b' });
      expect(stage.text()).toBe('initial:null');
    });
  });

  it('draws a View of the Actor it is given', () =>
    expect(views.list.actor).toBe(List));
  if (!('lazyTicker' in renderer)) return;
  const { html, lazyTicker, preload } = renderer;
  describe('a lazy View', () => {
    it('is loaded by preload, and says so', async () => {
      const ticker = lazyTicker({ id: 'ticker-loaded' });
      expect(ticker.loaded).toBe(false);
      expect(ticker.id).toBe('ticker-loaded');
      await ticker.preload();
      expect(ticker.loaded).toBe(true);
    });

    it('once loaded, is drawn by a server, which is told which lazy Views it drew', async () => {
      const ticker = lazyTicker({ id: 'ticker-served' });
      await ticker.preload();
      const page = app(renderer.views.page(ticker));
      const used = new Set<AnyLazyView>();
      const served = html(page({ onLazyView: (view) => used.add(view) }));
      expect(textOf(served)).toBe('0');
      expect([...used].map((view) => view.id)).toEqual(['ticker-served']);
    });

    it('preloaded by id, is taken over without drawing it again', async () => {
      const id = 'ticker-hydrated';
      const first = lazyTicker({ id });
      await first.preload();
      const served = html(app(renderer.views.page(first))());
      const ticker = lazyTicker({ id });
      await preload([id, 'not-a-lazy-view']);
      expect(ticker.loaded).toBe(true);
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      await stage.takeOver(
        served,
        app(renderer.views.page(ticker))({ fallback: 'loading' }),
      );
      expect(errors).not.toHaveBeenCalled();
      expect(stage.find('output').textContent).toBe('0');
    });

    it('not loaded yet, is the fallback in a browser until it is', async () => {
      let letThrough = () => {};
      const held = new Promise<void>((done) => (letThrough = done));
      const ticker = lazyTicker({ held });
      await stage.show(
        app(renderer.views.page(ticker))({ fallback: 'loading' }),
      );
      expect(stage.text()).toBe('loading');
      letThrough();
      await stage.until(() => stage.text() === '0');
    });

    it('is the root View too', async () => {
      await stage.show(app(lazyTicker())());
      await stage.until(() => stage.text() === '0');
    });
  });

  it('draws a lazy Child', () => {
    expect(renderer.views.page(lazyTicker()).actor).toBe(Page);
  });
};
