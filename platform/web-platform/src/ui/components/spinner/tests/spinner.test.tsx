import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Spinner } from '../index.ts';
import type { SpinnerProps } from '../index.ts';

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

const draw = (props: SpinnerProps = {}) => {
  act(() => root.render(<Spinner {...props} />));
  return host.firstElementChild as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Spinner', () => {
  it('is two dots that move, and pulses instead under reduced motion', () => {
    const drawn = classes(draw());
    const dots = [...host.querySelectorAll('span > span')].map(classes);
    expect(dots).toHaveLength(2);
    expect(dots[0]).toContain('animate-pair-back');
    expect(dots[1]).toContain('animate-pair-front');
    for (const dot of dots) expect(dot).toContain('motion-reduce:animate-none');
    expect(drawn).toContain('motion-reduce:animate-pulse');
    expect(drawn).toContain('size-4');
  });

  it('is a status named Loading by default', () => {
    const drawn = draw();
    expect(drawn.getAttribute('role')).toBe('status');
    expect(drawn.getAttribute('aria-label')).toBe('Loading');
    expect(draw({ label: 'Saving' }).getAttribute('aria-label')).toBe('Saving');
  });

  it('is only drawn when hidden from screen readers', () => {
    const drawn = draw({ 'aria-hidden': true });
    expect(drawn.getAttribute('aria-hidden')).toBe('true');
    expect(drawn.hasAttribute('role')).toBe(false);
    expect(drawn.hasAttribute('aria-label')).toBe(false);
  });
});
