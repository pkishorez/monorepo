// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../button/index.ts';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from '../index.ts';
import type { MenuProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Menu draws UI SDK's menu in the tokens: the menu in the shared layer,
 * each action in the shared row, a destructive one in its color, checks,
 * dots and submenu arrows drawn inside, and an app's class last. Its
 * trigger is drawn as a Button through `render`. The page here claims to
 * be a phone, so the popover is shown to stay a popover where UI SDK
 * would otherwise open a sheet.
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

const draw = (props: Partial<MenuProps>, items: ReactNode) => {
  act(() =>
    root.render(
      <Menu {...props}>
        <MenuTrigger render={<Button variant="secondary" />}>
          Actions
        </MenuTrigger>
        <MenuContent className="w-64">{items}</MenuContent>
      </Menu>,
    ),
  );
};

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

// Drawn as a Button, the trigger carries Button's slot, not the menu's.
const trigger = () =>
  host.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Menu', () => {
  it('draws its trigger as a Button through render', () => {
    draw({}, <MenuItem value="rename">Rename</MenuItem>);
    expect(classes(trigger())).toContain('bg-secondary');
    expect(trigger()?.textContent).toBe('Actions');
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens from its Button trigger', () => {
    draw({}, <MenuItem value="rename">Rename</MenuItem>);
    act(() => trigger()?.click());
    expect(slot('menu-content')).not.toBeNull();
    expect(trigger()?.getAttribute('aria-expanded')).toBe('true');
  });

  it('opens as a popover in the shared layer, even on a phone, with an app’s class last', () => {
    draw({ defaultOpen: true }, <MenuItem value="rename">Rename</MenuItem>);
    const content = slot('menu-content');
    expect(content?.getAttribute('data-presentation')).toBe('popover');
    expect(classes(content)).toContain('bg-popover');
    expect(classes(content)).toContain('w-64');
  });

  it('draws each action in the shared row, sized for a thumb first', () => {
    draw({ defaultOpen: true }, <MenuItem value="rename">Rename</MenuItem>);
    const item = slot('menu-item');
    // 44px under a thumb, shadcn's 32px under a mouse; 16px and 14px text.
    expect(classes(item)).toContain('min-h-item');
    expect(classes(item)).toContain('text-control');
    expect(classes(item)).toContain('data-highlighted:bg-foreground/5');
  });

  it('marks a destructive action, which its classes draw in its color', () => {
    draw(
      { defaultOpen: true },
      <MenuItem value="delete" destructive>
        Delete
      </MenuItem>,
    );
    const item = slot('menu-item');
    expect(item?.hasAttribute('data-destructive')).toBe(true);
    expect(classes(item)).toContain('data-destructive:text-destructive');
  });

  it('shows a shortcut’s keys inside the item', () => {
    draw(
      { defaultOpen: true },
      <MenuItem value="duplicate" shortcut="mod+d">
        Duplicate
      </MenuItem>,
    );
    expect(slot('menu-shortcut')?.textContent).toContain('D');
  });

  it('runs an action with its value', () => {
    const onAction = vi.fn();
    draw(
      { defaultOpen: true, onAction },
      <MenuItem value="rename">Rename</MenuItem>,
    );
    act(() => slot('menu-item')?.click());
    expect(onAction).toHaveBeenCalledWith('rename', expect.anything());
  });

  it('draws a check on a checked item and a dot on the chosen radio item', () => {
    draw(
      { defaultOpen: true },
      <>
        <MenuCheckboxItem value="wrap" defaultChecked>
          Word wrap
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuRadioGroup defaultValue="name">
          <MenuGroupLabel>Sort by</MenuGroupLabel>
          <MenuRadioItem value="name">Name</MenuRadioItem>
          <MenuRadioItem value="date">Date</MenuRadioItem>
        </MenuRadioGroup>
      </>,
    );
    const checkbox = slot('menu-checkbox-item');
    expect(checkbox?.hasAttribute('data-checked')).toBe(true);
    expect(checkbox?.querySelector('svg')).not.toBeNull();
    const chosen = document.querySelector(
      '[data-slot="menu-radio-item"][data-checked]',
    );
    expect(chosen?.textContent).toBe('Name');
    expect(
      chosen?.querySelector('[data-slot="menu-item-indicator"]'),
    ).not.toBeNull();
    expect(classes(slot('menu-separator'))).toContain('bg-border');
    expect(classes(slot('menu-group-label'))).toContain('text-caption');
  });

  it('draws an arrow on a submenu’s trigger', () => {
    draw(
      { defaultOpen: true },
      <MenuGroup>
        <MenuSub>
          <MenuSubTrigger>Share</MenuSubTrigger>
          <MenuSubContent>
            <MenuItem value="email">Email</MenuItem>
          </MenuSubContent>
        </MenuSub>
      </MenuGroup>,
    );
    const trigger = document.querySelector(
      '[aria-haspopup="menu"][role="menuitem"]',
    );
    expect(trigger?.textContent).toBe('Share');
    expect(trigger?.querySelector('svg')).not.toBeNull();
  });
});
