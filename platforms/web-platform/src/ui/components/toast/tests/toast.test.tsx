// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Toaster, createToaster } from '../index.ts';
import type { ToasterProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// jsdom runs no animations, and has no `getAnimations` for UI SDK to wait on.
Element.prototype.getAnimations ??= () => [];

/*
 * Toaster draws each toast in the queue it shows: its title and
 * description in their roles, its action as a Button, an × named for
 * screen readers, and the icon of its type. The region sits at the
 * bottom, at the end where there is room.
 */

let host: HTMLDivElement;
let root: Root;
let toast: ReturnType<typeof createToaster>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  toast = createToaster();
});

afterEach(() => {
  act(() => {
    toast.dismiss();
    root.unmount();
  });
  host.remove();
});

const mount = (props: Omit<ToasterProps, 'toaster'> = {}) =>
  act(() => root.render(<Toaster toaster={toast} {...props} />));

const show = (run: () => void) => act(run);

const part = (slot: string) =>
  document.querySelector(`[data-slot="${slot}"]`) as HTMLElement | null;

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Toaster', () => {
  it('sits at the bottom, at the end where there is room', () => {
    mount();
    show(() => toast('Changes saved'));
    const region = part('toast-region');
    expect(region?.dataset.side).toBe('bottom');
    expect(region?.dataset.align).toBe('end');
    expect(classes(region)).toContain('sm:w-sm');
  });

  it('keeps a swipe on a toast from any Gesture Zone around it', () => {
    mount();
    show(() => toast('Changes saved'));
    const region = part('toast-region');
    expect(region?.getAttribute('data-zone-gesture')).toBe('disabled');
    expect(part('toast')?.closest('[data-zone-gesture]')).toBe(region);
  });

  it('draws a toast’s title and description in their roles', () => {
    mount();
    show(() => toast('Event created', { description: 'Friday at 10:00' }));
    expect(part('toast-title')?.textContent).toBe('Event created');
    expect(classes(part('toast-title'))).toContain('text-label');
    expect(part('toast-description')?.textContent).toBe('Friday at 10:00');
    expect(classes(part('toast-description'))).toContain('text-caption');
    expect(classes(part('toast'))).toContain('bg-popover');
  });

  it('draws its action as a secondary Button', () => {
    mount();
    show(() =>
      toast('Message archived', {
        action: { label: 'Undo', onAction: () => {} },
      }),
    );
    const action = part('toast')?.querySelector('button:not([aria-label])');
    expect(action?.textContent).toBe('Undo');
    expect(classes(action ?? null)).toContain('bg-secondary');
  });

  it('draws an action with an href as a link', () => {
    mount();
    show(() =>
      toast('Invoice sent', { action: { label: 'View', href: '/invoice' } }),
    );
    const link = part('toast')?.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/invoice');
    expect(link?.textContent).toBe('View');
  });

  it('has an × named for screen readers, 44px under a thumb', () => {
    mount({ closeLabel: 'Schließen' });
    show(() => toast('Changes saved'));
    const close = part('toast')?.querySelector('[aria-label="Schließen"]');
    expect(close?.tagName).toBe('BUTTON');
    expect(classes(close ?? null)).toContain('size-control');
  });

  it('has no × when the toast can’t be dismissed', () => {
    mount();
    show(() => toast('Uploading', { dismissible: false }));
    expect(part('toast')?.querySelector('[aria-label="Close"]')).toBeNull();
  });

  it('shows what the toast is about, an error in the destructive color', () => {
    mount();
    show(() => toast.error('Couldn’t save changes'));
    const drawn = part('toast');
    expect(drawn?.dataset.type).toBe('error');
    expect(drawn?.querySelector('svg.text-destructive')).not.toBeNull();
  });

  it('shows a spinner while loading, hidden from screen readers', () => {
    mount();
    show(() => toast.loading('Saving…'));
    const spinner = part('toast')?.querySelector('.animate-spin');
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');
  });

  it('lets an app’s class win on the region', () => {
    mount({ className: 'sm:w-md' });
    show(() => toast('Changes saved'));
    expect(classes(part('toast-region'))).toContain('sm:w-md');
    expect(classes(part('toast-region'))).not.toContain('sm:w-sm');
  });
});
