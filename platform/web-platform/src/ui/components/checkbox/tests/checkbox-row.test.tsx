import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckboxRow } from '../index.ts';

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

const draw = (node: ReactNode) => act(() => root.render(node));

const press = (text: string) =>
  act(() => {
    const words = [...host.querySelectorAll('span')].find(
      (one) => one.children.length === 0 && one.textContent === text,
    );
    words?.click();
  });

describe('CheckboxRow', () => {
  it('is named by its title alone, and described by its caption', () => {
    draw(<CheckboxRow title="Feed the cat" caption="Ada-Mini" />);
    const box = host.querySelector('[role="checkbox"]');
    const says = (attribute: string) =>
      document.getElementById(box?.getAttribute(attribute) ?? '')?.textContent;
    expect(says('aria-labelledby')).toBe('Feed the cat');
    expect(says('aria-describedby')).toBe('Ada-Mini');
  });

  it('ticks once from a press on its words, and not at all when disabled', () => {
    const changed = vi.fn();
    const row = (isOff: boolean) => (
      <CheckboxRow
        title="Buy milk"
        caption="Today"
        disabled={isOff}
        onCheckedChange={changed}
      />
    );
    draw(row(false));
    press('Buy milk');
    expect(changed.mock.calls.map(([isOn]) => isOn)).toEqual([true]);
    press('Today');
    expect(changed.mock.calls.map(([isOn]) => isOn)).toEqual([true, false]);
    draw(row(true));
    press('Buy milk');
    expect(changed).toHaveBeenCalledTimes(2);
  });
});
