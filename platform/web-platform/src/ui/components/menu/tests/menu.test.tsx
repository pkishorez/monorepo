import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onFeedback, type Moment } from '../../../foundations/index.ts';
import { Button } from '../../button/index.ts';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '../index.ts';
import type { MenuProps } from '../index.ts';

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

const trigger = () =>
  host.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Menu', () => {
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
    expect(classes(item)).toContain('min-h-item');
    expect(classes(item)).toContain('text-control');
    expect(classes(item)).toContain('data-highlighted:bg-foreground/5');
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

  it('dims the page while open, unless not modal', () => {
    draw({ defaultOpen: true }, <MenuItem value="rename">Rename</MenuItem>);
    expect(slot('overlay')?.hasAttribute('data-open')).toBe(true);
    draw({ modal: false }, <MenuItem value="rename">Rename</MenuItem>);
    expect(slot('overlay')).toBeNull();
  });

  it('says that it opened, then each pick, once', () => {
    const heard: Array<Moment> = [];
    const stop = onFeedback((moment) => heard.push(moment));
    draw(
      {},
      <>
        <MenuItem>Rename</MenuItem>
        <MenuCheckboxItem value="pinned" closeOnSelect={false}>
          Pinned
        </MenuCheckboxItem>
        <MenuRadioGroup defaultValue="day">
          <MenuRadioItem value="week" closeOnSelect={false}>
            Week
          </MenuRadioItem>
        </MenuRadioGroup>
      </>,
    );
    act(() => trigger()?.click());
    expect(heard).toEqual(['open']);
    for (const name of ['menu-checkbox-item', 'menu-radio-item', 'menu-item']) {
      heard.length = 0;
      act(() => slot(name)?.click());
      expect(heard, name).toEqual(['change']);
    }
    stop();
  });

  it('opens where its button lies at rest, though the button has sunk', () => {
    const leftWhenButtonIs = (left: number, width: number) => {
      draw({}, <MenuItem>Rename</MenuItem>);
      const button = trigger()!;
      Object.defineProperty(button, 'offsetWidth', { value: 100 });
      Object.defineProperty(button, 'offsetHeight', { value: 40 });
      button.getClientRects = () => [new DOMRect()] as never;
      button.getBoundingClientRect = () => new DOMRect(left, 200, width, 40);
      act(() => button.click());
      const at = slot('menu-content')?.style.left;
      act(() => root.render(null));
      return at;
    };
    const resting = leftWhenButtonIs(200, 100);
    expect(resting).toBe('200px');
    expect(leftWhenButtonIs(205, 90)).toBe(resting);
  });
});
