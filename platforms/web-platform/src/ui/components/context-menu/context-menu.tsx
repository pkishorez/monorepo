import { MenuContextTrigger } from '@ui-sdk/react/menu';
import { useEffect, useRef } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Menu, MenuContent } from '../menu/index.ts';
import type { MenuProps } from '../menu/index.ts';
import { AREA_CLASS } from './styles.ts';

/*
 * The actions on one thing, opened from the thing itself: a right-click
 * under a mouse, a long press under a finger, Shift+F10 from the keys. It
 * is Menu with an area for a trigger, so the same items also open from a
 * "⋯" `MenuTrigger` inside the area, which is how people find them.
 *
 * UI SDK times the hold (500ms, dropped past 10px of movement) and keeps
 * its release from also clicking. This adds what the finger feels: the
 * area sinks as it is held, comes back as the menu opens, and the device
 * buzzes where a page can make it.
 */

const BUZZ_MS = 8;

export type ContextMenuProps = Omit<MenuProps, 'children' | 'items'> & {
  /** What the thing is called, which names its menu for screen readers. */
  readonly label: string;
  /** The menu: `MenuItem`s and the rest of Menu's parts. */
  readonly items: ReactNode;
  /** The thing the menu is about. A `MenuTrigger` inside it opens the same menu. */
  readonly children: ReactNode;
  /** Leaves the browser's own menu, and no long press. */
  readonly disabled?: boolean;
  /** Places the area. */
  readonly className?: string;
  /** What the area is drawn as: a `div` by default. */
  readonly render?: ComponentProps<typeof MenuContextTrigger>['render'];
};

/** Wraps one thing and opens its actions on a right-click or a long press. */
export function ContextMenu({
  label,
  items,
  children,
  disabled = false,
  className,
  render,
  onOpenChange,
  ...props
}: ContextMenuProps) {
  const area = useRef<HTMLDivElement>(null);
  const holding = () => area.current?.hasAttribute('data-holding') === true;

  // The finger that opened the menu is still down: what it does next must
  // not scroll the page under the menu. A Gesture Zone drops the touch by
  // itself. React's own touchmove is passive, so it cannot do this.
  useEffect(() => {
    const element = area.current;
    if (element === null) return;
    const stay = (event: TouchEvent) => {
      if (element.hasAttribute('data-held') && event.cancelable)
        event.preventDefault();
    };
    element.addEventListener('touchmove', stay, { passive: false });
    return () => element.removeEventListener('touchmove', stay);
  }, []);

  return (
    <Menu
      {...props}
      onOpenChange={(open, details) => {
        if (open && holding()) navigator.vibrate?.(BUZZ_MS);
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
      <MenuContent align="start" aria-label={label}>
        {items}
      </MenuContent>
    </Menu>
  );
}
