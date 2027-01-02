import { PlusIcon } from 'lucide-react';

export function DropHere() {
  return (
    <div className="pointer-events-none absolute inset-0 z-sticky p-3 transition-opacity duration-150 starting:opacity-0">
      <div className="grid size-full place-content-center justify-items-center gap-3 rounded-3xl border-2 border-dashed border-primary bg-background/90">
        <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground">
          <PlusIcon aria-hidden className="size-6" />
        </span>
        <p className="text-control font-medium">Drop to add to your message</p>
      </div>
    </div>
  );
}
