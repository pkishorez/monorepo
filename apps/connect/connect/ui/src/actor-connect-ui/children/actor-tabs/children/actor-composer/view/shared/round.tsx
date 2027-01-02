import type { MouseEvent, ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { MAIN_CLASS, SOFT_CLASS } from './styles.ts';

export function Round({
  label,
  surface = null,
  haptic = 'light',
  onPress,
  children,
}: {
  readonly label: string;
  readonly surface?: ReactNode;
  readonly haptic?: 'light' | 'firm' | 'none';
  readonly onPress: (event: MouseEvent) => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={surface === null ? 'ghost' : 'primary'}
      size="icon"
      haptic={haptic}
      className={cn(
        'size-12 shrink-0 rounded-full [&_svg]:size-5',
        surface === null ? SOFT_CLASS : MAIN_CLASS,
      )}
      aria-label={label}
      onClick={onPress}
    >
      {surface}
      {children}
    </Button>
  );
}
