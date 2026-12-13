import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SwitchRow } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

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

const draw = (node: ReactNode) => {
  act(() => root.render(node));
  return {
    row: host.querySelector('label') as HTMLLabelElement,
    title: host.querySelector('label span span') as HTMLElement,
    track: host.querySelector('[role="switch"]') as HTMLElement,
  };
};

describe('SwitchRow', () => {
  it('flips its Switch from a press anywhere on the row, once', () => {
    const changed = vi.fn();
    const { title, row, track } = draw(
      <SwitchRow
        title="Fake mode"
        caption="Ends when Connect closes."
        onCheckedChange={changed}
      />,
    );
    act(() => title.click());
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed.mock.calls[0]?.[0]).toBe(true);
    act(() => row.click());
    expect(changed).toHaveBeenCalledTimes(2);
    act(() => track.click());
    expect(changed).toHaveBeenCalledTimes(3);
    expect(track.getAttribute('aria-checked')).toBe('true');
  });

  it('washes on press at once, not after a delay', () => {
    const { row } = draw(<SwitchRow title="Fake mode" />);
    expect(row.className).toContain('active:bg-foreground/8');
    expect(row.className).not.toContain('delay');
  });

  it('shakes its Switch and changes nothing when disabled', () => {
    const changed = vi.fn();
    const { row, title, track } = draw(
      <SwitchRow title="Fake mode" disabled onCheckedChange={changed} />,
    );
    const animate = vi.fn();
    Object.assign(track, { animate, getAnimations: () => [] });
    act(() => {
      title.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      title.click();
    });
    expect(animate).toHaveBeenCalledTimes(1);
    expect(changed).not.toHaveBeenCalled();
    expect(row.hasAttribute('data-disabled')).toBe(true);
  });
});
