import { useId, useState, type ReactNode } from 'react';
import { ChevronDownIcon, RotateCcwIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';

export function Lab({
  children,
  hint,
}: {
  readonly children: ReactNode;
  readonly hint: string;
}) {
  const [open, setOpen] = useState(true);
  const [version, reset] = useState(0);
  const id = useId();
  return (
    <section
      aria-label="Playground"
      className="my-5 rounded-2xl border border-border bg-muted/30 px-2 sm:px-3"
    >
      <div className="flex items-center justify-between gap-2 py-1">
        <Button
          variant="ghost"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <ChevronDownIcon aria-hidden className={open ? '' : '-rotate-90'} />{' '}
          Playground
        </Button>
        <Button
          variant="ghost"
          disabled={!open}
          onClick={() => reset((n) => n + 1)}
        >
          <RotateCcwIcon aria-hidden />
          Reset
        </Button>
      </div>
      <div id={id} hidden={!open} className="pb-3">
        <p className="px-2 pb-3 text-sm text-muted-foreground">{hint}</p>
        <div
          key={version}
          className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
        >
          {children}
        </div>
      </div>
    </section>
  );
}
