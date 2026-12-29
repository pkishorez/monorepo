import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Button } from '../../button/index.ts';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '../index.ts';
import type { PopoverProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (query: string) =>
  ({
    matches: /pointer: coarse|max-width/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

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

const draw = (props: Partial<PopoverProps> = {}) =>
  act(() =>
    root.render(
      <Popover {...props}>
        <PopoverTrigger render={<Button variant="secondary" />}>
          Share
        </PopoverTrigger>
        <PopoverContent className="w-80">
          <PopoverTitle>Share this document</PopoverTitle>
          <PopoverDescription>
            Anyone with the link can view it.
          </PopoverDescription>
        </PopoverContent>
      </Popover>,
    ),
  );

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

const trigger = () =>
  document.querySelector<HTMLElement>('button[aria-haspopup]');

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

const gap = () => (slot('overlay') as HTMLElement).style.clipPath;

const isRefused = (name: string, target: Element | null) => {
  const event = new Event(name, { bubbles: true, cancelable: true });
  target?.dispatchEvent(event);
  return event.defaultPrevented;
};

describe('Popover', () => {
  it.each(['wheel', 'touchmove'])(
    'holds the page still under a %s while open, and scrolls itself',
    (name) => {
      draw({ open: true });
      expect(isRefused(name, host)).toBe(true);
      expect(isRefused(name, trigger())).toBe(true);
      expect(isRefused(name, slot('popover-content'))).toBe(false);
      draw({ open: false });
      expect(isRefused(name, host)).toBe(false);
    },
  );

  it('leaves zooming with the wheel to the browser while open', () => {
    draw({ open: true });
    const zoom = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
    });
    host.dispatchEvent(zoom);
    expect(zoom.defaultPrevented).toBe(false);
  });

  it('lets the page scroll when not modal', () => {
    draw({ open: true, modal: false });
    expect(isRefused('wheel', host)).toBe(false);
  });

  it('opens beside its trigger in the shared layer, even on a phone', () => {
    draw({ defaultOpen: true });
    const content = slot('popover-content');
    expect(content?.getAttribute('data-presentation')).toBe('popover');
    expect(classes(content)).toContain('bg-popover');
    expect(classes(content)).toContain('p-4');
    expect(classes(content)).not.toContain('p-1');
  });

  it('is named by its title and described by its description', () => {
    draw({ defaultOpen: true });
    const content = slot('popover-content');
    const title = slot('popover-title');
    expect(title?.textContent).toBe('Share this document');
    expect(content?.getAttribute('aria-labelledby')).toBe(title?.id);
    expect(content?.getAttribute('aria-describedby')).toBe(
      slot('popover-description')?.id,
    );
  });

  it('dims the page while open, all but its trigger', () => {
    draw();
    expect(slot('overlay')?.hasAttribute('data-open')).toBe(false);
    act(() => trigger()?.click());
    expect(slot('popover-content')).not.toBeNull();
    expect(slot('overlay')?.hasAttribute('data-open')).toBe(true);
    expect(gap()).toContain('path(');
  });

  it('keeps the page dimmed when an app stops it closing', () => {
    draw({
      defaultOpen: true,
      onOpenChange: (_open, details) => details.cancel(),
    });
    act(() => trigger()?.click());
    expect(slot('popover-content')).not.toBeNull();
    expect(slot('overlay')?.hasAttribute('data-open')).toBe(true);
  });

  it('leaves the page undimmed when not modal', () => {
    draw({ modal: false, defaultOpen: true });
    expect(slot('popover-content')).not.toBeNull();
    expect(slot('overlay')).toBeNull();
  });

  it('keeps a touch on its panel from any Gesture Zone around it', () => {
    draw({ defaultOpen: true });
    expect(slot('popover-content')?.getAttribute('data-zone-gesture')).toBe(
      'disabled',
    );
  });
});
