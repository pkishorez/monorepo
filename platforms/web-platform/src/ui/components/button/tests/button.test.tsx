// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BUTTON_FLUSH,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  ButtonTitle,
} from '../index.ts';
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

  it('is a primary button by default, a control tall: 44px under a thumb, 36px under a mouse', () => {
    const drawn = classes(draw({ children: 'Save' }));
    expect(drawn).toContain('bg-primary');
    expect(drawn).toContain('h-control');
    // Touch keeps its padding; a mouse takes shadcn's.
    expect(drawn).toContain('px-5');
    expect(drawn).toContain('pointer-fine:px-2.5');
  });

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

  it('never writes a pointer-fine height: the density sizes change on their own', () => {
    for (const size of BUTTON_SIZES)
      expect(size.className).not.toMatch(/pointer-fine:(h|size)-/);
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

  it('draws quiet as the muted color, turning to the text color on a faint wash', () => {
    const drawn = classes(
      draw({ variant: 'quiet', size: 'icon-sm', 'aria-label': 'Copy' }),
    );
    expect(drawn).toContain('text-muted-foreground');
    expect(drawn).toContain(
      'not-data-disabled:not-data-pending:hover:text-foreground',
    );
    expect(drawn).toContain(
      'not-data-disabled:not-data-pending:hover:bg-foreground/5',
    );
  });

  it('holds a ButtonTitle as a name over a subtitle, 44px at every pointer', () => {
    const drawn = draw({
      variant: 'ghost',
      size: 'title',
      children: <ButtonTitle subtitle="Ada-MacBook">Home server</ButtonTitle>,
    });
    expect(classes(drawn)).toContain('h-11');
    expect(drawn.querySelector('.text-bar')?.textContent).toBe('Home server');
    expect(drawn.querySelector('small')?.textContent).toBe('Ada-MacBook');
  });

  it('sits flush with the content’s edge, giving back exactly its own padding', () => {
    const start = classes(
      draw({ variant: 'ghost', flush: 'start', children: 'Details' }),
    );
    expect(start).toContain('-ms-5');
    expect(start).toContain('pointer-fine:-ms-2.5');
    const end = classes(
      draw({
        variant: 'ghost',
        size: 'icon-sm',
        flush: 'end',
        'aria-label': 'Next',
      }),
    );
    expect(end).toContain('-me-3');
    expect(end).toContain('pointer-fine:-me-2');
    // Every size gives back its padding at both pointers.
    for (const size of BUTTON_SIZES) {
      const padding = size.className.match(/(?<![:\w-])px-([\d.]+)/)?.[1];
      if (padding !== undefined)
        expect(BUTTON_FLUSH[size.name].start).toMatch(
          new RegExp(`^-ms-${padding.replace('.', '\\.')}`),
        );
    }
    expect(classes(draw({ children: 'Save' })).join(' ')).not.toMatch(
      /-m[se]-/,
    );
  });

  it('draws surface in the page’s color, so it shows on a muted surface', () => {
    const drawn = classes(draw({ variant: 'surface', children: 'Retry' }));
    expect(drawn).toContain('bg-background');
    expect(drawn).not.toContain('bg-secondary');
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

  it('draws a disabled primary as a muted fill at full strength, and fades the rest', () => {
    const primary = classes(draw({ disabled: true, children: 'Save' }));
    expect(primary).toContain('data-disabled:bg-muted');
    expect(primary).toContain('data-disabled:text-muted-foreground');
    expect(primary).toContain('data-disabled:opacity-100');
    expect(primary).not.toContain('data-disabled:opacity-50');
    for (const variant of ['secondary', 'ghost', 'destructive'] as const) {
      const drawn = classes(
        draw({ variant, disabled: true, children: 'Save' }),
      );
      expect(drawn).toContain('data-disabled:opacity-50');
      expect(drawn).not.toContain('data-disabled:bg-muted');
    }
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
