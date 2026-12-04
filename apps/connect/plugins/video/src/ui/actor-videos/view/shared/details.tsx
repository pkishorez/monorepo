import { type ReactNode, useId, useState } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';

export type DetailsProps = {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
};

export function Details({ label, className, children }: DetailsProps) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className={cn('mt-4 flex flex-col', className)}>
      <Button
        variant="ghost"
        aria-expanded={open}
        aria-controls={panel}
        flush="start"
        onClick={() => setOpen((was) => !was)}
        className="self-start"
      >
        Details
        <ChevronDownIcon
          aria-hidden
          className={cn(
            'transition-transform duration-150 ease-out motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </Button>
      <div id={panel} role="region" aria-label={label} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
