import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onHaptic } from '../../../foundations/index.ts';
import { Toaster, createToaster } from '../index.ts';
import type { ToasterProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

Element.prototype.getAnimations ??= () => [];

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
  it('is felt as what it says: lightly, unless it tells how something went', () => {
    const felt = vi.fn();
    const stop = onHaptic(felt);
    mount();
    show(() => toast('Changes saved'));
    show(() => toast.success('Installed'));
    show(() => toast.warning('Sign in again'));
    show(() => toast.error('Could not reach it'));
    show(() => toast.loading('Uploading'));
    stop();
    expect(felt.mock.calls.flat()).toEqual([
      'light',
      'success',
      'warning',
      'error',
    ]);
  });

  it('is felt once, also when it waited for room and comes back into view', async () => {
    const felt = vi.fn();
    mount();
    for (let i = 0; i < 5; i++)
      await act(async () => {
        toast.success('Installed ' + i);
      });
    const waited = toast.toasts().at(-1)!.title;
    expect(host.ownerDocument.body.textContent).not.toContain(waited);
    const stop = onHaptic(felt);
    for (let i = 0; i < 4; i++)
      await act(async () => {
        toast.dismiss(toast.toasts()[0]!.id);
      });
    stop();
    expect(host.ownerDocument.body.textContent).toContain(waited);
    expect(felt).not.toHaveBeenCalled();
  });

  it('is felt again when it says something new', () => {
    const felt = vi.fn();
    const stop = onHaptic(felt);
    mount();
    let id = '';
    show(() => {
      id = toast.loading('Uploading');
    });
    show(() => toast.success('Uploaded', { id }));
    stop();
    expect(felt.mock.calls.flat()).toEqual(['success']);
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

  it('shows a spinner while loading, hidden from screen readers', () => {
    mount();
    show(() => toast.loading('Saving…'));
    const spinner = part('toast')?.querySelector(':has(> .animate-pair-front)');
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');
  });
});
