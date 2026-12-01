// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '../index.ts';
import type { SelectProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Select draws UI SDK's select in the tokens: the trigger in the control
 * box with a chevron, the placeholder in a quieter color, the list in the
 * shared layer, a check on the chosen option, and an app's class last.
 * The page here claims to be a phone, so the popover is shown to stay a
 * popover where UI SDK would otherwise open a sheet.
 */

// What jsdom lacks and UI SDK asks for: media queries, answered as a
// phone would, running animations, of which there are none, and scrolling.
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

const draw = (props: Partial<SelectProps> = {}, content?: ReactNode) => {
  act(() =>
    root.render(
      <Select placeholder="Choose a role" {...props}>
        <SelectTrigger className="w-60">
          <SelectValue />
        </SelectTrigger>
        {content ?? (
          <SelectContent>
            <SelectItem value="viewer">Viewer</SelectItem>
            <SelectItem value="editor">Editor</SelectItem>
          </SelectContent>
        )}
      </Select>,
    ),
  );
};

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Select', () => {
  it('draws its trigger in the control box, sized for a thumb first', () => {
    draw();
    const trigger = slot('select-trigger');
    expect(trigger?.tagName).toBe('BUTTON');
    expect(classes(trigger)).toContain('h-control');
    expect(classes(trigger)).toContain('text-control');
    expect(trigger?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('lets an app’s class win over its own', () => {
    draw();
    expect(classes(slot('select-trigger'))).toContain('w-60');
    expect(classes(slot('select-trigger'))).not.toContain('w-full');
  });

  it('shows the placeholder, marked, while nothing is chosen', () => {
    draw();
    const value = slot('select-value');
    expect(value?.textContent).toBe('Choose a role');
    expect(value?.hasAttribute('data-placeholder')).toBe(true);
    expect(classes(value)).toContain('data-placeholder:text-muted-foreground');
  });

  it('shows the chosen option’s label', () => {
    draw({ defaultValue: 'editor' });
    expect(slot('select-value')?.textContent).toBe('Editor');
    expect(slot('select-value')?.hasAttribute('data-placeholder')).toBe(false);
  });

  it('opens as a popover in the shared layer, even on a phone, checking the chosen option', () => {
    draw({ defaultValue: 'editor', defaultOpen: true });
    const content = slot('select-content');
    expect(content?.getAttribute('data-presentation')).toBe('popover');
    expect(classes(content)).toContain('bg-popover');
    expect(classes(content)).toContain('max-h-(--available-height)');
    const options = document.querySelectorAll('[data-slot="select-item"]');
    expect(options).toHaveLength(2);
    expect(classes(options[0] ?? null)).toContain('min-h-item');
    const chosen = document.querySelector('[data-selected]');
    expect(chosen?.textContent).toBe('Editor');
    expect(chosen?.querySelector('svg')).not.toBeNull();
  });

  it('draws groups, their labels and separators', () => {
    draw(
      { defaultOpen: true },
      <SelectContent>
        <SelectGroup>
          <SelectGroupLabel>Plans</SelectGroupLabel>
          <SelectItem value="free">Free</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectItem value="enterprise">Enterprise</SelectItem>
      </SelectContent>,
    );
    expect(classes(slot('select-group-label'))).toContain('text-caption');
    expect(classes(slot('select-separator'))).toContain('bg-border');
  });

  it('chooses an option when it is pressed', () => {
    draw({ defaultOpen: true });
    const editor = [
      ...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]'),
    ].find((option) => option.textContent === 'Editor');
    act(() => editor?.click());
    expect(slot('select-value')?.textContent).toBe('Editor');
  });
});
