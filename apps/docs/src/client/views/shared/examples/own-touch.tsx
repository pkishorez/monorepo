import type { ReactNode } from 'react';
import { GestureZone } from '@kestack/use-gesture';

const SELECTABLE = {
  userSelect: 'auto',
  WebkitUserSelect: 'auto',
  WebkitTouchCallout: 'default',
} as const;

export function OwnTouch({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <GestureZone trapped style={SELECTABLE} className={className}>
      {children}
    </GestureZone>
  );
}
