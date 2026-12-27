import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TitleDrawer, TitleDrawerFact, TitleDrawerLoading } from '../index.ts';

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
