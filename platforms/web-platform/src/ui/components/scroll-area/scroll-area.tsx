import {
  ScrollAreaContent as ContentPrimitive,
  ScrollAreaCorner as CornerPrimitive,
  ScrollArea as Primitive,
  ScrollAreaScrollbar as ScrollbarPrimitive,
  ScrollAreaThumb as ThumbPrimitive,
  ScrollAreaViewport as ViewportPrimitive,
} from '@ui-sdk/react/scroll-area';
import type {
  ScrollAreaController,
  ScrollAreaType,
} from '@ui-sdk/react/scroll-area';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  ROOT_CLASS,
  SCROLLBAR_CLASS,
  THUMB_CLASS,
  VIEWPORT_CLASS,
} from './styles.ts';

/*
 * A region that scrolls inside itself, with a thin scrollbar drawn in
 * the tokens in place of the browser's. It is UI SDK's ScrollArea, where
 * the browser still does the scrolling, so the wheel, a finger, the keys
 * and find in page all work as they always do. This adds how the
 * scrollbars look, and puts the parts together: an app writes one
 * element around what scrolls.
 *
 * `className` is the area's: give it its size there. Every other prop
 * lands on the viewport, the element that scrolls, so `role`,
 * `aria-label` and `onScroll` mean what they would on any scroller.
 */

export type ScrollAreaProps = Omit<
  ComponentProps<typeof ViewportPrimitive>,
  'className' | 'children'
> & {
  /** Which way it scrolls. Default: `vertical`. */
  readonly orientation?: 'vertical' | 'horizontal' | 'both';
  /** When the scrollbars show. Default: `hover`, while pointed at or scrolling. */
  readonly type?: ScrollAreaType;
  /** Keeps the end in view as the content grows, like a chat or a log. */
  readonly stickToEnd?: boolean;
  /** Scrolls it from anywhere: make one with `createScrollAreaController`. */
  readonly controller?: ScrollAreaController;
  /** Added last to the area, so it wins: give it its size here. */
  readonly className?: string;
  readonly children?: ReactNode;
};

function Scrollbar({
  orientation,
}: {
  readonly orientation: 'vertical' | 'horizontal';
}) {
  return (
    <ScrollbarPrimitive orientation={orientation} className={SCROLLBAR_CLASS}>
      <ThumbPrimitive className={THUMB_CLASS} />
    </ScrollbarPrimitive>
  );
}

export function ScrollArea({
  orientation = 'vertical',
  type,
  stickToEnd,
  controller,
  className,
  children,
  ...props
}: ScrollAreaProps) {
  const vertical = orientation !== 'horizontal';
  const horizontal = orientation !== 'vertical';
  return (
    <Primitive
      {...(type === undefined ? {} : { type })}
      {...(stickToEnd === undefined ? {} : { stickToEnd })}
      {...(controller === undefined ? {} : { controller })}
      className={cn(ROOT_CLASS, className)}
    >
      <ViewportPrimitive {...props} className={VIEWPORT_CLASS}>
        <ContentPrimitive>{children}</ContentPrimitive>
      </ViewportPrimitive>
      {vertical ? <Scrollbar orientation="vertical" /> : null}
      {horizontal ? <Scrollbar orientation="horizontal" /> : null}
      {vertical && horizontal ? <CornerPrimitive /> : null}
    </Primitive>
  );
}
