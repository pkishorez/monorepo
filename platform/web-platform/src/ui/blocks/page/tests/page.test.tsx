import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Header, HeaderActions, HeaderTitle } from '../../header/index.ts';
import { Dock, Page, useShortcut } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let wide = false;
window.matchMedia = (query: string) =>
  ({
    matches: query.includes('min-width') ? wide : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  wide = false;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (node: ReactNode) => act(() => root.render(node));

const press = (key: string, target: EventTarget = document.body) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });

const header = (
  <Header>
    <HeaderTitle subtitle="MacBook">Fix the bug</HeaderTitle>
    <HeaderActions>
      <button type="button">More</button>
    </HeaderActions>
  </Header>
);

describe('Page', () => {
  it('says its notices above its content, and leaves out what is null', () => {
    const page = (said: boolean) => (
      <Page
        notices={[
          null,
          said ? { id: 'update', content: <p>Update available</p> } : null,
        ]}
      >
        <p>Hello</p>
      </Page>
    );
    draw(page(false));
    const hello = host.querySelector('p');
    expect(host.textContent).toBe('Hello');
    draw(page(true));
    expect(host.textContent).toBe('Update availableHello');
    expect([...host.querySelectorAll('p')].at(-1)).toBe(hello);
  });

  it('draws its header, with one h1, a subtitle and its own buttons', () => {
    draw(
      <Page header={header}>
        <p>Hello</p>
      </Page>,
    );
    const page = host.querySelector('section[data-place="page"]')!;
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent).toBe('Fix the bug');
    expect(page.textContent).toContain('MacBook');
    expect(page.textContent).toContain('More');
  });

  it('shows the header’s hairline once its content has scrolled under it', () => {
    draw(<Page header={header}>Hello</Page>);
    const bar = host.querySelector('header')!;
    expect(bar.hasAttribute('data-under')).toBe(false);
    const scroller = bar.nextElementSibling as HTMLElement;
    act(() => {
      scroller.scrollTop = 40;
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(bar.hasAttribute('data-under')).toBe(true);
  });

  it('lets a header outside a page say for itself whether something is under it', () => {
    draw(
      <Header under>
        <HeaderTitle>Alone</HeaderTitle>
      </Header>,
    );
    expect(host.querySelector('header')?.hasAttribute('data-under')).toBe(true);
  });
});

describe('Dock and useShortcut', () => {
  function Keyed({ run }: { readonly run: () => void }) {
    useShortcut('n', run);
    return <input aria-label="Field" />;
  }

  it('runs a shortcut, but not while typing', () => {
    const run = vi.fn();
    draw(<Keyed run={run} />);
    press('n');
    expect(run).toHaveBeenCalledTimes(1);
    press('n', host.querySelector('input')!);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('presses its button from its key, and says why it is off', () => {
    const save = vi.fn();
    draw(
      <Page
        header={header}
        dock={
          <Dock shortcut="s" reason="Fill in a name first">
            <button type="button" onClick={save}>
              Save
            </button>
          </Dock>
        }
      />,
    );
    press('s');
    expect(save).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('Fill in a name first');
    expect(
      host
        .querySelector('[aria-keyshortcuts]')
        ?.getAttribute('aria-keyshortcuts'),
    ).toBe('s');
  });

  it('moves a `bar` dock into the header from md, and keeps it at the foot below', () => {
    const page = (
      <Page
        header={header}
        dock={
          <Dock bar>
            <button type="button">Save</button>
          </Dock>
        }
      />
    );
    draw(page);
    expect(host.querySelector('header')?.textContent).not.toContain('Save');
    act(() => root.unmount());
    root = createRoot(host);
    wide = true;
    draw(page);
    expect(host.querySelector('header')?.textContent).toContain('Save');
  });
});
