import { MenuContextTrigger } from '@ui-sdk/react/menu';
import { useEffect, useRef } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Menu, MenuContent } from '../menu/index.ts';
import type { MenuProps } from '../menu/index.ts';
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
};

/**
 * Wraps one thing and opens its actions on a right-click or a long press.
 *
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
  onOpenChange,
  ...props
}: ContextMenuProps) {
  const area = useRef<HTMLDivElement>(null);
  const holding = () => area.current?.hasAttribute('data-holding') === true;

  useEffect(() => {
    const element = area.current;
    if (element === null) return;
    const keepPageStillWhileHeld = (event: TouchEvent) => {
      if (element.hasAttribute('data-held') && event.cancelable)
        event.preventDefault();
    };
    element.addEventListener('touchmove', keepPageStillWhileHeld, {
      passive: false,
    });
    return () =>
      element.removeEventListener('touchmove', keepPageStillWhileHeld);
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
