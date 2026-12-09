import { ChevronDownIcon } from 'lucide-react';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import type { Place } from '../logic/shared/index.ts';

export function Title({ picked }: { readonly picked: Place }) {
  return (
    <>
      <SidebarTrigger
        aria-label={`${picked.name} on ${picked.computer}. Show every Instance`}
        className="inline-flex max-w-full items-center gap-1.5 rounded-md text-left outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:opacity-60"
      >
        <span className="truncate">{picked.computer}</span>
        <ChevronDownIcon
          aria-hidden
          strokeWidth={2.25}
          className="mt-0.5 size-5 shrink-0 text-muted-foreground"
        />
      </SidebarTrigger>
      <span className="hidden md:inline">{picked.computer}</span>
    </>
  );
}
