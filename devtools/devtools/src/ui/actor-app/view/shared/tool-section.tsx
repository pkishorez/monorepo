import { ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { cn } from '@kestack/web-platform/ui/foundations';

export const SIDEBAR_ROW =
  'group/row flex min-h-item w-full items-center gap-1 rounded-control pe-2 text-left text-control text-muted-foreground touch-manipulation outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5 pointer-fine:hover:bg-foreground/5 pointer-fine:hover:text-foreground';

export const TWISTIE =
  'size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none';

export function ToolSection({
  title,
  count,
  children,
}: {
  readonly title: string;
  readonly count?: number | undefined;
  readonly children: ReactNode;
}) {
  return (
    <Collapsible defaultOpen className="flex flex-col">
      <CollapsibleTrigger
        chevron={false}
        className="flex min-h-item w-full gap-1 rounded-control ps-2 pe-2 text-caption font-semibold data-open:text-muted-foreground not-data-disabled:hover:text-foreground"
      >
        <ChevronRightIcon
          aria-hidden
          className={cn(TWISTIE, 'group-data-open/collapsible:rotate-90')}
        />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {count !== undefined && (
          <span className="font-normal tabular-nums">{count}</span>
        )}
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className="relative before:pointer-events-none before:absolute before:inset-y-0 before:start-4 before:border-s-(length:--hairline) before:border-border">
          {children}
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}
