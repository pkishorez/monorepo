import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  TitleDrawer,
  TitleDrawerFact,
  TitleDrawerLoading,
  TitleDrawerUpdate,
} from '../index.ts';
import type { TitleDrawerUpdateProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (query: string) =>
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

  it('marks its line with a dot only when something is not well', () => {
    const tone = () =>
      host.querySelector<HTMLElement>('[role="status"] [data-tone]')?.dataset
        .tone;
    expect(tone()).toBeUndefined();
    act(() =>
      root.render(
        <TitleDrawer
          title="Library"
          tone="waiting"
          line="Update available"
          open={false}
          onOpenChange={() => {}}
          sections={[{ name: 'About', content: null }]}
        />,
      ),
    );
    expect(tone()).toBe('waiting');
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

  describe('its update row', () => {
    const NOTHING = { isChecking: false, problem: null };
    const draw = (
      update: TitleDrawerUpdateProps['update'],
      check: TitleDrawerUpdateProps['check'] = NOTHING,
      releasedAt?: string,
    ) => {
      const pressed: Array<'check' | 'update'> = [];
      act(() =>
        root.render(
          <TitleDrawerUpdate
            releasedAt={releasedAt}
            update={update}
            check={check}
            onCheck={() => pressed.push('check')}
            onUpdate={() => pressed.push('update')}
          />,
        ),
      );
      return pressed;
    };
    const title = () => host.querySelector('[role="status"]')?.textContent;
    const alert = () => host.querySelector('[role="alert"]')?.textContent;
    const button = () => host.querySelector('button');

    it('says it is up to date and since when, and checks when asked', () => {
      const pressed = draw(null, NOTHING, new Date().toISOString());
      expect(title()).toBe('Up to date');
      expect(host.textContent).toContain('Released just now');
      expect(button()?.textContent).toBe('Check for updates');
      act(() => button()?.click());
      expect(pressed).toEqual(['check']);
    });

    it('says nothing of a release nobody knows the day of', () => {
      draw(null);
      expect(host.textContent).not.toContain('Released');
    });

    it('checks once at a time, its button keeping its words', () => {
      const pressed = draw(null, { isChecking: true, problem: null });
      expect(title()).toBe('Checking…');
      expect(button()?.textContent).toBe('Check for updates');
      act(() => button()?.click());
      expect(pressed).toEqual([]);
    });

    it('never says it is up to date after a check that failed', () => {
      draw(null, { isChecking: false, problem: 'Cloud can’t be reached' });
      expect(title()).toBe('Couldn’t check');
      expect(alert()).toBe('Cloud can’t be reached');
    });

    it('offers an update, and says while it goes and why it failed', () => {
      const waits = {
        line: 'Todos will restart.',
        isUpdating: false,
        problem: null,
      };
      const pressed = draw(waits, NOTHING, new Date().toISOString());
      expect(title()).toBe('Update available');
      expect(host.textContent).toContain(
        'Released just now. Todos will restart.',
      );
      expect(host.querySelector('[data-tone]')).toHaveProperty(
        'dataset.tone',
        'waiting',
      );
      act(() => button()?.click());
      expect(pressed).toEqual(['update']);
      draw({ ...waits, isUpdating: true });
      expect(button()).toBeNull();
      expect(title()).toBe('Updating…');
      draw({ ...waits, problem: 'Cloud can’t be reached' });
      expect(alert()).toBe('Cloud can’t be reached');
    });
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
