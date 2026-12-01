// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Shell } from '../../shell/index.ts';
import {
  Dock,
  Stack,
  StackAside,
  StackBack,
  StackScreen,
  useShortcut,
  useStack,
  useStackPlace,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * The stack from WIDE: screens side by side, a column and the main area,
 * placed by what each screen says it is. jsdom draws no CSS, so these
 * read what the stack decides: which layer holds a column, which is
 * live, where the dock went, and what the back button and the keys do.
 * How it looks is checked in a browser, on the docs.
 */

// jsdom has no media queries: the screen is as wide as `wide` says.
let wide = true;
window.matchMedia = (query: string) =>
  ({
    matches: query.includes('min-width: 64rem') ? wide : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  wide = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const draw = (node: ReactNode) => act(() => root.render(node));
const layer = (name: string) =>
  host.querySelector<HTMLElement>(`[data-stack-layer="${name}"]`);
const press = (key: string, target: EventTarget = document.body) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });

function List({ open }: { readonly open?: string }) {
  return (
    <StackScreen
      column
      title="Videos"
      largeTitle="Videos"
      start={<StackBack>Connect</StackBack>}
    >
      <ul>
        {['one', 'two'].map((name) => (
          <li key={name}>
            <button
              type="button"
              aria-current={open === name ? 'page' : undefined}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
    </StackScreen>
  );
}

function Detail({ name }: { readonly name: string }) {
  return (
    <StackScreen start={<StackBack>Videos</StackBack>} title={name}>
      <p>{name}</p>
    </StackScreen>
  );
}

describe('Stack from WIDE', () => {
  it('stands a column below beside the main screen on top, live: no inert, no aria-hidden', () => {
    draw(
      <Stack screen="one" below={<List open="one" />} onBack={() => {}}>
        <Detail name="one" />
      </Stack>,
    );
    const below = layer('below')!;
    const top = layer('top')!;
    expect(below.hasAttribute('inert')).toBe(false);
    expect(below.hasAttribute('aria-hidden')).toBe(false);
    expect(below.className).toContain('lg:flex-none');
    expect(below.className).not.toContain('lg:hidden');
    expect(top.className).toContain('lg:flex-1');
    expect(below.querySelector('section')?.dataset.place).toBe('column');
    expect(top.querySelector('section')?.dataset.place).toBe('main');
  });

  it('hides a column below that the top screen does not belong to, and keeps it inert', () => {
    draw(
      <Stack screen="home" below={<List />} beside={false} onBack={() => {}}>
        <Detail name="home" />
      </Stack>,
    );
    const below = layer('below')!;
    expect(below.className).toContain('lg:hidden');
    expect(below.hasAttribute('inert')).toBe(true);
    expect(layer('top')?.className).toContain('lg:flex-1');
  });

  it('draws `empty` beside a column on top, and hides the main screen below', () => {
    draw(
      <Stack
        screen="list"
        below={<Detail name="home" />}
        onBack={() => {}}
        empty={<p>Pick a video</p>}
      >
        <List />
      </Stack>,
    );
    const empty = host.querySelector<HTMLElement>('[data-stack-empty]')!;
    expect(empty.textContent).toBe('Pick a video');
    expect(empty.hasAttribute('data-on')).toBe(true);
    expect(layer('top')?.className).toContain('lg:flex-none');
    expect(layer('below')?.className).toContain('lg:hidden');
  });

  it('hides a main screen below a main screen, and keeps it inert', () => {
    draw(
      <Stack
        screen="b"
        below={<Detail name="home" />}
        onBack={() => {}}
        empty={<p>Pick</p>}
      >
        <Detail name="settings" />
      </Stack>,
    );
    expect(layer('below')?.className).toContain('lg:hidden');
    expect(layer('below')?.hasAttribute('inert')).toBe(true);
    expect(layer('top')?.className).toContain('lg:flex-1');
    expect(
      host.querySelector('[data-stack-empty]')?.hasAttribute('data-on'),
    ).toBe(false);
  });

  it('draws a column’s title in its header, always, and no large title and no back', () => {
    draw(
      <Stack screen="list" onBack={() => {}}>
        <List />
      </Stack>,
    );
    const header = host.querySelector('header')!;
    expect(header.querySelector('h2')?.textContent).toBe('Videos');
    expect(host.querySelector('h1')).toBeNull();
    expect(host.textContent).not.toContain('Connect');
  });

  it('draws no back in a main screen beside the column below', () => {
    draw(
      <Stack screen="one" below={<List open="one" />} onBack={() => {}}>
        <Detail name="one" />
      </Stack>,
    );
    expect(layer('top')?.textContent).not.toContain('Videos');
  });

  it('draws no back inside a Shell, where its nav leads back', () => {
    draw(
      <Shell aria-label="Connect" nav={<a href="/">Overview</a>}>
        <Stack screen="b" below={<Detail name="home" />} onBack={() => {}}>
          <Detail name="settings" />
        </Stack>
      </Shell>,
    );
    expect(layer('top')?.querySelector('button')).toBeNull();
  });

  it('keeps the back, and goes back at once, where nothing else leads back', () => {
    const onBack = vi.fn();
    draw(
      <Stack screen="b" below={<Detail name="home" />} onBack={onBack}>
        <Detail name="settings" />
      </Stack>,
    );
    const back = layer('top')?.querySelector('button');
    expect(back?.textContent).toBe('Videos');
    act(() => back?.click());
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('tells a screen beside the column so, and where it is drawn', () => {
    const seen: Array<string> = [];
    function Probe() {
      const stack = useStack();
      seen.push(`${useStackPlace()}:${stack?.belowIsColumn}`);
      return <StackScreen title="probe" />;
    }
    draw(
      <Stack screen="one" below={<List />} onBack={() => {}}>
        <Probe />
      </Stack>,
    );
    expect(seen.at(-1)).toBe('main:true');
  });

  it('puts the dock at the header’s end in a main screen, its reason first, and its key on the button', () => {
    const add = vi.fn();
    draw(
      <StackScreen
        title="Ada"
        dock={
          <Dock reason="You’re offline." shortcut="n">
            <button type="button" onClick={add}>
              Add instance
            </button>
          </Dock>
        }
      >
        Body
      </StackScreen>,
    );
    const header = host.querySelector('header')!;
    const button = header.querySelector('button')!;
    expect(button.textContent).toBe('Add instance');
    expect(header.textContent).toContain('You’re offline.');
    expect(
      host.querySelector('[data-stack-scroll]')?.nextElementSibling,
    ).toBeNull();
    expect(button.getAttribute('aria-keyshortcuts')).toBe('n');
    expect(button.title).toBe('Add instance (N)');
    press('n');
    expect(add).toHaveBeenCalledOnce();
  });

  it('puts a column’s dock in its header and its reason under it', () => {
    draw(
      <StackScreen
        column
        title="Ada"
        dock={
          <Dock reason="You’re offline.">
            <button type="button">Add</button>
          </Dock>
        }
      />,
    );
    const header = host.querySelector('header')!;
    const row = header.firstElementChild!;
    expect(row.textContent).toContain('Add');
    expect(row.textContent).not.toContain('offline');
    expect(header.textContent).toContain('You’re offline.');
  });

  it('makes a `top` dock a row at the top of the content, and its key focuses the field', () => {
    draw(
      <StackScreen
        title="Groceries"
        dock={
          <Dock wide="top" shortcut="n">
            <input aria-label="New to-do" />
            <button type="button">Add</button>
          </Dock>
        }
      >
        <p>Milk</p>
      </StackScreen>,
    );
    const content = host.querySelector('[data-stack-scroll]')!;
    const field = content.querySelector('input')!;
    expect(field).not.toBeNull();
    expect(content.textContent?.indexOf('Add')).toBeLessThan(
      content.textContent!.indexOf('Milk'),
    );
    press('n');
    expect(document.activeElement).toBe(field);
  });

  it('keeps the dock at the bottom below WIDE, with no key', () => {
    wide = false;
    const add = vi.fn();
    draw(
      <StackScreen
        dock={
          <Dock shortcut="n">
            <button type="button" onClick={add}>
              Add
            </button>
          </Dock>
        }
      />,
    );
    expect(host.querySelector('header')?.textContent).not.toContain('Add');
    expect(
      host.querySelector('[data-stack-scroll]')?.nextElementSibling
        ?.textContent,
    ).toContain('Add');
    expect(
      host.querySelector('button')?.hasAttribute('aria-keyshortcuts'),
    ).toBe(false);
    press('n');
    expect(add).not.toHaveBeenCalled();
  });

  it('draws an aside beside its screen from WIDE only', () => {
    const screen = (
      <StackScreen
        title="Groceries"
        aside={
          <StackAside title="Todos" aria-label="Lists">
            <p>lists</p>
          </StackAside>
        }
      />
    );
    draw(screen);
    const aside = host.querySelector('aside[aria-label="Lists"]')!;
    expect(aside.nextElementSibling?.tagName).toBe('SECTION');
    expect(aside.querySelector('[data-sidebar-scroll]')?.textContent).toBe(
      'lists',
    );
    wide = false;
    act(() => root.unmount());
    root = createRoot(host);
    draw(screen);
    expect(host.querySelector('aside')).toBeNull();
  });

  it('gives the keyboard to the column’s current row when the list moves below', () => {
    function App() {
      const [open, setOpen] = useState<string | null>(null);
      const list = (
        <StackScreen column title="Videos">
          {['one', 'two'].map((name) => (
            <button
              key={name}
              type="button"
              aria-current={open === name ? 'page' : undefined}
              onClick={() => setOpen(name)}
            >
              {name}
            </button>
          ))}
        </StackScreen>
      );
      return (
        <Stack
          screen={open ?? 'list'}
          move={open ? 'push' : 'back'}
          below={open ? list : undefined}
          onBack={() => setOpen(null)}
        >
          {open ? <Detail name={open} /> : list}
        </Stack>
      );
    }
    draw(<App />);
    const two = Array.from(host.querySelectorAll('button')).find(
      (button) => button.textContent === 'two',
    )!;
    act(() => two.focus());
    act(() => two.click());
    const current = layer('below')?.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe('two');
    expect(document.activeElement).toBe(current);
  });
});

describe('useShortcut', () => {
  function Key({
    run,
    enabled,
  }: {
    readonly run: () => void;
    readonly enabled?: boolean;
  }) {
    useShortcut('n', run, enabled);
    return <input aria-label="field" />;
  }

  it('runs on its key with no modifier, from WIDE', () => {
    const run = vi.fn();
    draw(<Key run={run} />);
    press('n');
    press('N');
    expect(run).toHaveBeenCalledTimes(2);
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'n',
          metaKey: true,
          bubbles: true,
        }),
      );
    });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('leaves the key to a field, an open dialog or menu, and to everything below WIDE', () => {
    const run = vi.fn();
    draw(<Key run={run} />);
    press('n', host.querySelector('input')!);
    expect(run).not.toHaveBeenCalled();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);
    press('n');
    expect(run).not.toHaveBeenCalled();
    dialog.setAttribute('inert', '');
    press('n');
    expect(run).toHaveBeenCalledOnce();
    dialog.remove();
    wide = false;
    act(() => root.unmount());
    root = createRoot(host);
    draw(<Key run={run} />);
    press('n');
    expect(run).toHaveBeenCalledOnce();
  });

  it('is off while not enabled', () => {
    const run = vi.fn();
    draw(<Key run={run} enabled={false} />);
    press('n');
    expect(run).not.toHaveBeenCalled();
  });
});
