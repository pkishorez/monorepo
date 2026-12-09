// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TabBar, TabBarGroup, TabBarItem } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * The tab bar holds no state: the app marks the current tab, and a tab is
 * a button or what `render` draws. A tab in a capsule rides its pill; one
 * on its own is a circle. Dragging the pill needs layout, so it is checked
 * in a browser on the docs.
 */

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const byLabel = (label: string) =>
  host.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;

describe('TabBar', () => {
  it('is a named nav of tabs, the current one marked, each named by its label', () => {
    act(() =>
      root.render(
        <TabBar aria-label="Connect">
          <TabBarGroup>
            <TabBarItem aria-label="Todos" current>
              T
            </TabBarItem>
            <TabBarItem aria-label="Notes">N</TabBarItem>
          </TabBarGroup>
        </TabBar>,
      ),
    );
    expect(host.querySelector('nav')?.getAttribute('aria-label')).toBe(
      'Connect',
    );
    expect(byLabel('Todos').getAttribute('aria-current')).toBe('page');
    expect(byLabel('Todos').title).toBe('Todos');
    expect(byLabel('Notes').hasAttribute('aria-current')).toBe(false);
    expect(byLabel('Notes').getAttribute('type')).toBe('button');
  });

  it('draws a tab on its own as a circle, and one in a capsule without', () => {
    act(() =>
      root.render(
        <TabBar aria-label="Connect">
          <TabBarGroup>
            <TabBarItem aria-label="Todos">T</TabBarItem>
          </TabBarGroup>
          <TabBarItem aria-label="Settings">S</TabBarItem>
        </TabBar>,
      ),
    );
    expect(byLabel('Settings').parentElement!.className).toContain('size-16');
    expect(byLabel('Settings').className).toContain(
      'aria-[current=page]:bg-background',
    );
    expect(byLabel('Todos').className).toContain('w-18');
  });

  it('presses as a button, and draws as a link through `render`', () => {
    const pressed: Array<string> = [];
    act(() =>
      root.render(
        <TabBar aria-label="Connect">
          <TabBarGroup>
            <TabBarItem
              aria-label="Todos"
              onClick={() => pressed.push('todos')}
            >
              T
            </TabBarItem>
            <TabBarItem aria-label="Notes" render={<a href="#notes" />}>
              N
            </TabBarItem>
          </TabBarGroup>
        </TabBar>,
      ),
    );
    act(() => byLabel('Todos').click());
    expect(pressed).toEqual(['todos']);
    expect(byLabel('Notes').tagName).toBe('A');
    expect(byLabel('Notes').getAttribute('href')).toBe('#notes');
  });

  it('puts a badge on the icon’s corner only when given one', () => {
    act(() =>
      root.render(
        <TabBar aria-label="Connect">
          <TabBarItem aria-label="Todos" badge={<i data-testid="dot" />}>
            T
          </TabBarItem>
          <TabBarItem aria-label="Notes" badge={false}>
            N
          </TabBarItem>
        </TabBar>,
      ),
    );
    expect(
      byLabel('Todos').querySelector('[data-testid="dot"]'),
    ).not.toBeNull();
    expect(byLabel('Notes').querySelectorAll('span').length).toBe(1);
  });
});
