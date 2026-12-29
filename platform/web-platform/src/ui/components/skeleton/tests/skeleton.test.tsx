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

describe('Skeleton', () => {
  it('is hidden from screen readers', () => {
    expect(draw().getAttribute('aria-hidden')).toBe('true');
  });
});
