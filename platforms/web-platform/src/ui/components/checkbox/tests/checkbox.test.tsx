// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Checkbox, CheckboxGroup } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Checkbox draws UI SDK's checkbox in the tokens: sized for a thumb first
 * with a 44px target, an app's class last and winning, a check or a dash
 * drawn inside, and UI SDK's states on the element, where the classes
 * read them.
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

const draw = (node: ReactNode) => {
  act(() => root.render(node));
  return host.querySelector('[role="checkbox"]') as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Checkbox', () => {
  it('is sized for a thumb first, with a 44px target that goes under a mouse', () => {
    const drawn = classes(draw(<Checkbox aria-label="Accept" />));
    expect(drawn).toContain('size-5');
    expect(drawn).toContain('pointer-fine:size-4');
    expect(drawn).toContain('after:size-11');
    expect(drawn).toContain('pointer-fine:after:hidden');
  });

  it('lets an app’s class win over its own', () => {
    const drawn = classes(
      draw(<Checkbox aria-label="Accept" className="border-ring" />),
    );
    expect(drawn).toContain('border-ring');
    expect(drawn).not.toContain('border-input');
  });

  it('toggles when its label is clicked', () => {
    const drawn = draw(
      <label>
        <Checkbox />
        Accept terms
      </label>,
    );
    expect(drawn.getAttribute('aria-checked')).toBe('false');
    act(() => host.querySelector('label')?.click());
    expect(drawn.getAttribute('aria-checked')).toBe('true');
    expect(drawn.hasAttribute('data-checked')).toBe(true);
  });

  it('draws a check when checked and a dash when indeterminate', () => {
    const check = draw(<Checkbox aria-label="All" defaultChecked />);
    const checkPath = check.querySelector('svg')?.innerHTML;
    const mixed = draw(
      <Checkbox key="mixed" aria-label="All" defaultChecked="indeterminate" />,
    );
    expect(mixed.getAttribute('aria-checked')).toBe('mixed');
    expect(mixed.hasAttribute('data-indeterminate')).toBe(true);
    expect(mixed.querySelector('svg')?.innerHTML).not.toBe(checkPath);
  });

  it('hides its mark from screen readers, which hear the state instead', () => {
    const drawn = draw(<Checkbox aria-label="Accept" defaultChecked />);
    expect(drawn.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });

  it('marks itself disabled and invalid', () => {
    const drawn = draw(<Checkbox aria-label="Accept" disabled aria-invalid />);
    expect(drawn.hasAttribute('data-disabled')).toBe(true);
    expect(drawn.getAttribute('aria-invalid')).toBe('true');
    expect(classes(drawn)).toContain('aria-invalid:border-destructive');
  });
});

describe('CheckboxGroup', () => {
  it('keeps one list of checked values, and lets an app’s class win', () => {
    let value: string[] = [];
    act(() =>
      root.render(
        <CheckboxGroup
          aria-label="Toppings"
          className="gap-6"
          defaultValue={['cheese']}
          onValueChange={(next) => (value = next)}
        >
          <Checkbox value="cheese" aria-label="Cheese" />
          <Checkbox value="olives" aria-label="Olives" />
        </CheckboxGroup>,
      ),
    );
    const group = host.querySelector('[role="group"]') as HTMLElement;
    expect(classes(group)).toContain('gap-6');
    expect(classes(group)).not.toContain('gap-4');
    act(() =>
      (host.querySelectorAll('[role="checkbox"]')[1] as HTMLElement).click(),
    );
    expect(value).toEqual(['cheese', 'olives']);
  });

  it('gives a parent checkbox the mixed state while some are checked', () => {
    act(() =>
      root.render(
        <CheckboxGroup
          aria-label="Toppings"
          defaultValue={['cheese']}
          allValues={['cheese', 'olives']}
        >
          <Checkbox parent aria-label="Select all" />
          <Checkbox value="cheese" aria-label="Cheese" />
          <Checkbox value="olives" aria-label="Olives" />
        </CheckboxGroup>,
      ),
    );
    const parent = host.querySelector('[role="checkbox"]') as HTMLElement;
    expect(parent.getAttribute('aria-checked')).toBe('mixed');
  });
});
