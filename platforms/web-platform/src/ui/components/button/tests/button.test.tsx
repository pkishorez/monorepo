// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUTTON_SIZES, BUTTON_VARIANTS, Button } from '../index.ts';
import type { ButtonProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Button draws UI SDK's button in the tokens: each variant and size its
 * own classes, an app's class last and winning, and UI SDK's states on
 * the element, where the classes read them.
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

const draw = (props: ButtonProps) => {
  act(() => root.render(<Button {...props} />));
  return host.firstElementChild as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Button', () => {
  it('draws each variant and size in its own classes', () => {
    for (const variant of BUTTON_VARIANTS)
      for (const size of BUTTON_SIZES) {
        const drawn = classes(
          draw({ variant: variant.name, size: size.name, children: 'Go' }),
        );
        for (const name of [variant.className, size.className]
          .join(' ')
          .split(' '))
          expect(drawn).toContain(name);
      }
  });

  it('is a primary button by default, sized for a thumb first', () => {
    const drawn = classes(draw({ children: 'Save' }));
    expect(drawn).toContain('bg-primary');
    expect(drawn).toContain('h-11');
    expect(drawn).toContain('pointer-fine:h-9');
  });

  it('lets an app’s class win over its own', () => {
    const drawn = classes(
      draw({ className: 'w-full bg-secondary', children: 'Save' }),
    );
    expect(drawn).toContain('w-full');
    expect(drawn).toContain('bg-secondary');
    expect(drawn).not.toContain('bg-primary');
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
