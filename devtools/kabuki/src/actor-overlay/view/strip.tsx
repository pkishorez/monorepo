import { XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';

export function Strip({
  onClose,
  children,
}: {
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label="States"
      data-slot="states-strip"
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
      className="pointer-events-auto relative w-[26rem] max-w-full rounded-sheet border border-border bg-popover text-popover-foreground shadow-popup [--close-room:2.5rem]"
    >
      {children}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Hide the states"
        className="absolute top-1 right-1 text-muted-foreground"
        onClick={onClose}
      >
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}
