// @vitest-environment jsdom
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

/*
 * Empty is plain elements in a centered frame: each part in its role and
 * its slot, the icon hidden from screen readers, and an app's class last
 * and winning.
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

const classes = (element: Element) => element.className.split(' ');

describe('Empty', () => {
  it('centers its parts in one frame', () => {
    const frame = draw();
    expect(frame.dataset.slot).toBe('empty');
    expect(classes(frame)).toContain('items-center');
    expect(classes(frame)).toContain('text-center');
    expect(frame.children).toHaveLength(4);
  });

  it('draws its text in roles: the title leads, the description reads', () => {
    draw();
    expect(classes(part('empty-title'))).toContain('text-lede');
    expect(part('empty-title').textContent).toBe('No messages yet');
    expect(classes(part('empty-description'))).toEqual(
      expect.arrayContaining(['text-body', 'text-muted-foreground']),
    );
    expect(classes(part('empty-description'))).toContain('max-w-prose');
  });

  it('hides its icon from screen readers', () => {
    draw();
    expect(part('empty-icon').getAttribute('aria-hidden')).toBe('true');
  });

  it('holds its actions', () => {
    draw();
    expect(part('empty-actions').querySelector('button')).not.toBeNull();
  });

  it('lets an app’s class win over its own', () => {
    const drawn = classes(draw('py-6'));
    expect(drawn).toContain('py-6');
    expect(drawn).not.toContain('py-12');
  });
});
