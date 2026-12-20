import { createMenuController, MenuContextTrigger } from '@ui-sdk/react/menu';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Menu, MenuContent } from '../menu/index.ts';
import type { MenuProps } from '../menu/index.ts';
import { slideFrom } from './slide.ts';
import { AREA_CLASS } from './styles.ts';

const BUZZ_MS = 8;

export type ContextMenuProps = Omit<MenuProps, 'children' | 'items'> & {
  /** What the thing is called, which names its menu for screen readers. */
  readonly label: string;
  /** The menu: `MenuItem`s and the rest of Menu's parts. */
  readonly items: ReactNode;
  /** The thing the menu is about; a `MenuTrigger` inside it opens the same menu. */
  readonly children: ReactNode;
  /** Leaves the browser's own menu, and no long press. */
  readonly disabled?: boolean;
  /** Places the area. */
  readonly className?: string;
  /** What the area is drawn as: a `div` by default. */
  readonly render?: ComponentProps<typeof MenuContextTrigger>['render'];
  /** Which edge of its trigger the menu lines up with: `end` for a "⋯" at the end of a row. */
  readonly align?: 'start' | 'end';
};

/**
 * Wraps one thing and opens its actions on a right-click or a long press.
 *
 * The finger that held it open may slide to an action and lift to run it, or
 * lift away from the menu to close it; lifted where it was, the menu stays.
 * Shift+F10 opens it from the keys. A "⋯" `MenuTrigger` inside the area
 * opens the same items, which is how people find them.
 */
export function ContextMenu({
  label,
  items,
  children,
  disabled = false,
  className,
  render,
  align = 'start',
  onOpenChange,
  controller,
  ...props
}: ContextMenuProps) {
  const [own] = useState(() => createMenuController<unknown, string>());
  const menu = controller ?? own;
  const area = useRef<HTMLDivElement>(null);
  const finger = useRef<PointerEvent>(null);
  const stopSlide = useRef(() => {});
  const holding = () => area.current?.hasAttribute('data-holding') === true;

  useEffect(() => {
    const element = area.current;
    if (element === null) return;
    const keepPageStillWhileHeld = (event: TouchEvent) => {
      if (element.hasAttribute('data-held') && event.cancelable)
        event.preventDefault();
    };
    const remember = (event: PointerEvent) => {
      finger.current = event;
    };
    element.addEventListener('pointerdown', remember, true);
    element.addEventListener('touchmove', keepPageStillWhileHeld, {
      passive: false,
    });
    return () => {
      stopSlide.current();
      element.removeEventListener('pointerdown', remember, true);
      element.removeEventListener('touchmove', keepPageStillWhileHeld);
    };
  }, []);

  return (
    <Menu
      {...props}
      controller={menu}
      onOpenChange={(open, details) => {
        if (open && holding()) {
          navigator.vibrate?.(BUZZ_MS);
          stopSlide.current();
          if (finger.current !== null)
            stopSlide.current = slideFrom(finger.current, () => menu.close());
        }
        onOpenChange?.(open, details);
      }}
    >
      <MenuContextTrigger
        ref={area}
        disabled={disabled}
        className={cn(AREA_CLASS, className)}
        {...(render && { render })}
      >
        {children}
      </MenuContextTrigger>
      <MenuContent align={align} aria-label={label}>
        {items}
      </MenuContent>
    </Menu>
  );
}
