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
import { CONTENT_CLASS } from '../styles.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia ??= (query: string) =>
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

describe('Popover', () => {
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

  it('lets an app’s class win over its own', () => {
    draw({ defaultOpen: true });
    expect(classes(slot('popover-content'))).toContain('w-80');
    expect(classes(slot('popover-content'))).not.toContain('w-72');
  });

  it('dims the page while open, and lifts its trigger above the dim', () => {
    draw();
    expect(slot('overlay')?.hasAttribute('data-open')).toBe(false);
    expect(classes(trigger())).toContain('data-open:z-lifted');
    act(() => trigger()?.click());
    expect(slot('popover-content')).not.toBeNull();
    expect(slot('overlay')?.hasAttribute('data-open')).toBe(true);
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

  it('leaves the page undimmed, and its trigger where it is, when not modal', () => {
    draw({ modal: false, defaultOpen: true });
    expect(slot('popover-content')).not.toBeNull();
    expect(slot('overlay')).toBeNull();
    expect(classes(trigger())).not.toContain('data-open:z-lifted');
  });

  it('draws its trigger as the Button it is rendered as', () => {
    draw();
    expect(trigger()?.textContent).toBe('Share');
    expect(classes(trigger())).toContain('rounded-control');
  });

  it('keeps a touch on its panel from any Gesture Zone around it', () => {
    draw({ defaultOpen: true });
    expect(slot('popover-content')?.getAttribute('data-zone-gesture')).toBe(
      'disabled',
    );
  });

  it('lets a command that is its whole content draw the one edge', () => {
    const classes = CONTENT_CLASS.split(' ');
    expect(classes).toContain('has-[>[data-slot=command]]:p-0');
    expect(classes).toContain('[&>[data-slot=command]]:border-0');
  });
});
