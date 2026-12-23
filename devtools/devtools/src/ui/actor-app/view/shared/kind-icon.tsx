import { AppWindowIcon, SquareTerminalIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { SessionKind } from '@kestack/devtools-kabuki/devtools';

const ICON = { Page: AppWindowIcon, Program: SquareTerminalIcon } as const;

export function KindIcon({
  kind,
  className,
}: {
  readonly kind: SessionKind;
  readonly className?: string;
}) {
  const Icon = ICON[kind];
  return (
    <Icon
      aria-hidden
      data-kind={kind}
      className={cn('size-4 shrink-0 text-muted-foreground', className)}
    />
  );
}
