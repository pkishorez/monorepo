import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Skeleton } from '../index.ts';
import type { SkeletonProps } from '../index.ts';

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

const draw = (props: SkeletonProps = {}) => {
  act(() => root.render(<Skeleton {...props} />));
  return host.firstElementChild as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Skeleton', () => {
  it('is a muted block that shows late, and pulses only where motion is welcome', () => {
    const drawn = classes(draw());
    expect(drawn).toContain('bg-muted');
    expect(drawn).toContain('rounded-inset');
    expect(drawn).toContain('animate-shown-late');
    expect(drawn).toContain(
      'motion-safe:[animation:var(--animate-pulse),var(--animate-shown-late)]',
    );
  });

  it('takes its size from the app, whose class wins', () => {
    const drawn = classes(draw({ className: 'h-4 w-48 rounded-full' }));
    expect(drawn).toContain('h-4');
    expect(drawn).toContain('w-48');
    expect(drawn).toContain('rounded-full');
    expect(drawn).not.toContain('rounded-inset');
  });

  it('is hidden from screen readers', () => {
    expect(draw().getAttribute('aria-hidden')).toBe('true');
  });
});
