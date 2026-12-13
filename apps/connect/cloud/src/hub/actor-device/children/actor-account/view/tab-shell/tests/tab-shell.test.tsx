import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { TabShell, TabShellPanel } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const TABS = [
  { id: 'todos', label: 'Todos', icon: <svg /> },
  {
    id: 'notes',
    label: 'Notes',
    description: 'Notes on Ada-MacBook',
    icon: <svg />,
  },
  { id: 'computers', label: 'Computers', icon: <svg />, end: true },
];

const draw = (current: string, chosen: Array<string> = [], filled = false) => {
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() =>
    root.render(
      <TabShell
        aria-label="Connect"
        tabs={TABS}
        current={current}
        filled={filled}
        onSelect={(id) => chosen.push(id)}
      >
        <TabShellPanel id="todos">
          <iframe title="Todos" />
        </TabShellPanel>
        <TabShellPanel id="computers">
          <p>Computers</p>
        </TabShellPanel>
      </TabShell>,
    ),
  );
  return { host, root };
};

describe('TabShell', () => {
  it('keeps the tab bar while a page fills the screen, slid away under it and out of reach', () => {
    const { host, root } = draw('todos', [], true);
    const bar = host.querySelector('nav') as HTMLElement;
    expect(bar).not.toBeNull();
    expect(bar.hasAttribute('data-filled')).toBe(true);
    expect(bar.hasAttribute('inert')).toBe(true);
    expect(bar.className).toContain('data-filled:translate-y-full');
    expect(bar.className).toContain('transition-[translate]');
    act(() => root.unmount());
  });

  it('floats the tab bar over the panels and says it covers app frames, so a frame never changes size when the bar slides', () => {
    const { host, root } = draw('todos');
    const bar = host.querySelector('nav') as HTMLElement;
    expect(bar.hasAttribute('data-covers-frames')).toBe(true);
    expect(bar.className).toContain('absolute');
    expect(bar.hasAttribute('data-filled')).toBe(false);
    act(() => root.unmount());
  });

  it('keeps the Hub’s own panels clear of the bar, and lets an app’s frame run under it', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    act(() =>
      root.render(
        <TabShell
          aria-label="Connect"
          tabs={TABS}
          current="todos"
          onSelect={() => {}}
        >
          <TabShellPanel id="todos" bleed>
            <iframe title="Todos" />
          </TabShellPanel>
          <TabShellPanel id="computers">
            <p>Computers</p>
          </TabShellPanel>
        </TabShell>,
      ),
    );
    const panel = (id: string) =>
      host.querySelector(`[data-tab-panel="${id}"]`) as HTMLElement;
    expect(panel('computers').className).toContain('pb-(--tab-bar-room)');
    expect(panel('todos').className).not.toContain('pb-(--tab-bar-room)');
    act(() => root.unmount());
  });

  it('marks the current tab, and names each by its description when it has one', () => {
    const { host, root } = draw('computers');
    const tabs = [...host.querySelectorAll('nav button')];
    expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'Todos',
      'Notes on Ada-MacBook',
      'Computers',
    ]);
    expect(tabs.map((tab) => tab.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'page',
    ]);
    act(() => root.unmount());
  });

  it('keeps a panel that is not current out of sight and inert but laid out, so its frame stays loaded at its real size', () => {
    const { host, root } = draw('computers');
    const todos = host.querySelector<HTMLElement>('[data-tab-panel="todos"]');
    expect(todos?.className).toContain('invisible');
    expect(todos?.hidden).toBe(false);
    expect(todos?.hasAttribute('inert')).toBe(true);
    expect(todos?.querySelector('iframe')).not.toBeNull();
    const computers = host.querySelector<HTMLElement>(
      '[data-tab-panel="computers"]',
    );
    expect(computers?.className).not.toContain('invisible');
    act(() => root.unmount());
  });

  it('says which tab was pressed', () => {
    const chosen: Array<string> = [];
    const { host, root } = draw('todos', chosen);
    act(() => host.querySelectorAll<HTMLElement>('nav button')[1]?.click());
    expect(chosen).toEqual(['notes']);
    act(() => root.unmount());
  });
});
