import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TitleDrawer,
  TitleDrawerFact,
  TitleDrawerLoading,
  TitleDrawerUpdate,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

let host: HTMLDivElement;
let root: Root;

function Place() {
  const [open, setOpen] = useState(false);
  return (
    <TitleDrawer
      title="Library"
      tone="ready"
      line="All Computers"
      open={open}
      onOpenChange={setOpen}
      sections={[
        { name: 'Computers', content: <p>Ada-Mini</p> },
        {
          name: 'About',
          content: (
            <ul>
              <TitleDrawerFact name="Version">0.0.1</TitleDrawerFact>
            </ul>
          ),
        },
      ]}
    />
  );
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<Place />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const dialog = () => document.querySelector('[role="dialog"]');

describe('TitleDrawer', () => {
  it('is the screen’s h1, with its line as a status and not in its name', () => {
    expect(host.querySelector('h1')?.textContent).toBe('Library');
    expect(host.querySelector('[role="status"]')?.textContent).toBe(
      'All Computers',
    );
    expect(dialog()).toBeNull();
  });

  it('opens on its first tab, with the others beside it', () => {
    act(() => host.querySelector('button')?.click());
    expect(dialog()?.textContent).toContain('Ada-Mini');
    expect(
      [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.getAttribute('aria-selected'),
      ),
    ).toEqual(['true', 'false']);
    expect(dialog()?.textContent).toContain('Version0.0.1');
  });

  it('opens on the tab it is told to', () => {
    act(() =>
      root.render(
        <TitleDrawer
          title="Library"
          tone="ready"
          line="Update available"
          open
          onOpenChange={() => {}}
          opensOn="About"
          sections={[
            { name: 'Computers', content: null },
            { name: 'About', content: null },
          ]}
        />,
      ),
    );
    expect(
      [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.getAttribute('aria-selected'),
      ),
    ).toEqual(['false', 'true']);
  });

  it('shows one section with no tab, and may say nothing under its title', () => {
    act(() =>
      root.render(
        <TitleDrawer
          title="Connect"
          tone="idle"
          line={null}
          open
          onOpenChange={() => {}}
          sections={[{ name: 'About', content: <p>Your Computers</p> }]}
        />,
      ),
    );
    expect(dialog()?.textContent).toContain('Your Computers');
    expect(document.querySelector('[role="tab"]')).toBeNull();
    expect(host.querySelector('[role="status"]')?.childElementCount).toBe(0);
  });

  it('offers an update, and says while it goes and why it failed', () => {
    const update = vi.fn();
    const draw = (isUpdating: boolean, problem: string | null) =>
      act(() =>
        root.render(
          <TitleDrawerUpdate
            line="Todos will restart."
            isUpdating={isUpdating}
            problem={problem}
            onUpdate={update}
          />,
        ),
      );
    draw(false, null);
    expect(host.textContent).toContain('Todos will restart.');
    act(() => host.querySelector('button')?.click());
    expect(update).toHaveBeenCalledOnce();
    draw(true, null);
    expect(host.querySelector('button')).toBeNull();
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      'Updating…',
    );
    draw(false, 'Cloud can’t be reached');
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      'Cloud can’t be reached',
    );
  });

  it('has its title at once while its place loads, and says so late', () => {
    act(() =>
      root.render(<TitleDrawerLoading title="Library" line="Connecting…" />),
    );
    expect(document.querySelector('h1')?.textContent).toBe('Library');
    expect(document.querySelector('button')).toBeNull();
    const line = document.querySelector('[role="status"]');
    expect(line?.textContent).toBe('Connecting…');
    expect(line?.className).toContain('animate-shown-late');
  });
});
