import { ChevronDownIcon } from 'lucide-react';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import type { Place } from '../logic/shared/index.ts';

export function Title({ picked }: { readonly picked: Place }) {
  return (
    <>
      <SidebarTrigger
        aria-label={`${picked.name} on ${picked.computer}. Show every Instance`}
        className="-mx-2 -my-1.5 inline-flex max-w-full items-center gap-1 rounded-md px-2 py-1.5 text-left transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/8"
      >
        <span className="truncate">{picked.name}</span>
        <ChevronDownIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </SidebarTrigger>
      <span className="hidden md:inline">{picked.name}</span>
    </>
  );
}
