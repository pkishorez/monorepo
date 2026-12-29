import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUTTON_SIZES, Button } from '../index.ts';
import type { ButtonProps } from '../index.ts';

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

const draw = (props: ButtonProps) => {
  act(() => root.render(<Button {...props} />));
  return host.firstElementChild as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Button', () => {
  it('has shadcn’s sizes, each from the density foundation', () => {
    const height = Object.fromEntries(
      BUTTON_SIZES.map((size) => [
        size.name,
        size.className.split(' ').find((name) => /^(h|size)-/.test(name)),
      ]),
    );
    expect(height).toEqual({
      default: 'h-control',
      sm: 'h-control-sm',
      xs: 'h-control-xs',
      icon: 'size-control',
      'icon-sm': 'size-control-sm',
      'icon-xs': 'size-control-xs',
      title: 'h-11',
    });
  });

  it('gives a small button a 44px target on touch, a band up and down that a mouse drops', () => {
    for (const name of ['sm', 'xs', 'icon-sm', 'icon-xs'] as const) {
      const drawn = classes(draw({ size: name, children: 'Go' }));
      expect(drawn).toContain('after:h-11');
      expect(drawn).toContain('after:inset-x-0');
      expect(drawn).toContain('pointer-fine:after:hidden');
    }
    expect(classes(draw({ children: 'Go' }))).not.toContain('after:h-11');
  });

  it('is a native button that does nothing in a form unless told', () => {
    const drawn = draw({ children: 'Save' });
    expect(drawn.tagName).toBe('BUTTON');
    expect(drawn.getAttribute('type')).toBe('button');
  });

  it('marks itself disabled', () => {
    expect(
      draw({ disabled: true, children: 'Save' }).hasAttribute('data-disabled'),
    ).toBe(true);
  });

  it('is pending while the Promise its click returns runs', async () => {
    let finish = () => {};
    const drawn = draw({
      onClick: () => new Promise<void>((resolve) => (finish = resolve)),
      children: 'Save',
    });
    act(() => drawn.click());
    expect(drawn.hasAttribute('data-pending')).toBe(true);
    expect(drawn.getAttribute('aria-busy')).toBe('true');
    await act(async () => finish());
    expect(drawn.hasAttribute('data-pending')).toBe(false);
  });

  it('keeps its label for screen readers and hides its spinner from them', () => {
    const drawn = draw({ children: 'Save' });
    expect(drawn.textContent).toBe('Save');
    expect(drawn.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('becomes a link through render', () => {
    const drawn = draw({
      render: <a href="/settings" />,
      children: 'Settings',
    });
    expect(drawn.tagName).toBe('A');
    expect(drawn.getAttribute('href')).toBe('/settings');
  });
});
