import { ChevronRightIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Fold({ isOpen }: { readonly isOpen: boolean }) {
  return (
    <ChevronRightIcon
      aria-hidden
      className={cn(
        'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none',
        isOpen && 'rotate-90',
      )}
    />
  );
}
