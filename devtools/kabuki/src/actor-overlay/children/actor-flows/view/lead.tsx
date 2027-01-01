import { CheckIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { ListCheck } from '@kestack/web-platform/ui/blocks/list';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowMark } from '../shape.ts';

export function Fold({ isOpen }: { readonly isOpen: boolean }) {
  return (
    <ListCheck>
      <ChevronRightIcon
        aria-hidden
        className={cn(
          'size-4 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none',
          isOpen && 'rotate-90',
        )}
      />
    </ListCheck>
  );
}

export function Mark({ mark }: { readonly mark: FlowMark }) {
  switch (mark) {
    case 'Passed':
      return (
        <CheckIcon
          aria-label="Passed"
          className="size-4 text-muted-foreground"
        />
      );
    case 'Failed':
      return <XIcon aria-label="Failed" className="size-4 text-destructive" />;
    case 'None':
      return null;
  }
}
