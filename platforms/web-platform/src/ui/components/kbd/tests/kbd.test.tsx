// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Kbd } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Kbd is a key cap in a `kbd`: what it is given, or a shortcut written
 * once and shown as the platform writes it, in the color of the text
 * around it, and an app's class last.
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

const draw = (element: React.ReactElement) => {
  act(() => root.render(element));
  return host.querySelector('kbd') as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Kbd', () => {
  it('shows a key as it is given, in a kbd', () => {
    const key = draw(<Kbd>Esc</Kbd>);
    expect(key.dataset.slot).toBe('kbd');
    expect(key.textContent).toBe('Esc');
  });

  it('takes its color from the text around it, in caption', () => {
    const key = draw(<Kbd>Space</Kbd>);
    expect(classes(key)).toEqual(
      expect.arrayContaining(['text-caption', 'text-current/70']),
    );
  });

  it('shows a shortcut as the platform writes it', () => {
    const key = draw(<Kbd keys="mod+k" />);
    expect(key.textContent).toMatch(/⌘\s*K|Ctrl\s*\+\s*K/);
  });

  it("puts an app's class last, so it wins", () => {
    const key = draw(<Kbd className="text-primary-foreground">↑</Kbd>);
    expect(classes(key).at(-1)).toBe('text-primary-foreground');
  });
});
