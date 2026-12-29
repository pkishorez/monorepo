import { bindHold } from '@ui-sdk/core';
import { createMenuController } from '@ui-sdk/react/menu';
import { mergeProps, renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, MouseEvent, ReactNode, RefObject } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { Menu, MenuContent } from '../menu/index.ts';
import type { MenuProps } from '../menu/index.ts';
import { NoDimSource, useDimSource } from '../shared/index.ts';
import { slideFrom } from './slide.ts';
import { AREA_CLASS } from './styles.ts';

const HOLD_MS = 350;

const pointOf = ({
  clientX: x,
  clientY: y,
}: {
  readonly clientX: number;
  readonly clientY: number;
}) => ({ x, y });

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
  readonly render?: RenderProp;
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
  controller,
  ...props
}: ContextMenuProps) {
  const [own] = useState(() => createMenuController<unknown, string>());
  const menu = controller ?? own;
  const area = useRef<HTMLDivElement>(null);
  const stopSlide = useRef(() => {});

  useEffect(() => {
    const element = area.current;
    if (element === null || disabled) return;
    const letGo = bindHold(element, {
      delay: HOLD_MS,
      keys: [],
      onPress: ({ input }) => input === 'touch',
      onHold: ({ event }) => {
        const finger = event as PointerEvent;
        feedback('pass');
        void menu.open({ event, anchor: pointOf(finger), focus: 'popup' });
        stopSlide.current();
        stopSlide.current = slideFrom(finger, () => menu.close());
      },
    });
    const keepPageStillWhileHeld = (event: TouchEvent) => {
      if (element.hasAttribute('data-held') && event.cancelable)
        event.preventDefault();
    };
    element.addEventListener('touchmove', keepPageStillWhileHeld, {
      passive: false,
    });
    return () => {
      letGo();
      stopSlide.current();
      element.removeEventListener('touchmove', keepPageStillWhileHeld);
    };
  }, [disabled, menu]);

  const openAt = (event: MouseEvent<HTMLElement>) => {
    if (disabled) return;
    event.preventDefault();
    if (event.currentTarget.hasAttribute('data-holding')) return;
    const fromKeys = event.button !== 2 && !event.ctrlKey;
    void menu.open({
      event: event.nativeEvent,
      anchor: fromKeys ? (event.target as Element) : pointOf(event),
      focus: fromKeys ? 'first' : 'popup',
    });
  };

  return (
    <Menu {...props} controller={menu}>
      <Area
        area={area}
        onContextMenu={openAt}
        className={cn(AREA_CLASS, className)}
        render={render}
      >
        <NoDimSource>{children}</NoDimSource>
      </Area>
      <MenuContent align={align} aria-label={label}>
        {items}
      </MenuContent>
    </Menu>
  );
}

function Area({
  area,
  render,
  ...props
}: Omit<ComponentProps<'div'>, 'ref'> & {
  readonly area: RefObject<HTMLDivElement | null>;
  readonly render: RenderProp | undefined;
}) {
  const refs = mergeProps({ ref: useDimSource() }, { ref: area });
  return renderElement(
    'div',
    { ...props, ...refs, 'data-slot': 'context-menu' },
    render,
  );
}
