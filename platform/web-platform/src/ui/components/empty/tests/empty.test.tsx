import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '../index.ts';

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

const draw = (className = '') => {
  act(() =>
    root.render(
      <Empty className={className}>
        <EmptyIcon>
          <svg />
        </EmptyIcon>
        <EmptyTitle>No messages yet</EmptyTitle>
        <EmptyDescription>Messages you send show up here.</EmptyDescription>
        <EmptyActions>
          <button type="button">New message</button>
        </EmptyActions>
      </Empty>,
    ),
  );
  return host.firstElementChild as HTMLElement;
};

const part = (slot: string) =>
  host.querySelector(`[data-slot="${slot}"]`) as HTMLElement;

describe('Empty', () => {
  it('hides its icon from screen readers', () => {
    draw();
    expect(part('empty-icon').getAttribute('aria-hidden')).toBe('true');
  });
});
