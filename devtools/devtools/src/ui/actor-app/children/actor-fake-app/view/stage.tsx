import { ArrowUpRightIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import { embeddedOf } from '../shared/index.js';

export function Stage({
  app,
}: {
  readonly app: {
    readonly id: string;
    readonly name: string;
    readonly url: string;
    readonly builtAt: number;
  };
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<string | null>(null);

  useEffect(() => {
    const shown = frame.current;
    if (shown === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) return;
      const { width, height } = entry.contentRect;
      setSize(`${Math.round(width)} × ${Math.round(height)}`);
    });
    observer.observe(shown);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex size-full min-w-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-3 border-b-(length:--hairline) border-border pr-2 pl-4 text-caption text-muted-foreground max-md:hidden">
        <span className="min-w-0 truncate">{app.name} · fake</span>
        <span className="ml-auto shrink-0 tabular-nums">{size}</span>
        <Button
          size="xs"
          variant="quiet"
          render={<a href={app.url} target="_blank" rel="noreferrer" />}
        >
          Open in a tab <ArrowUpRightIcon aria-hidden />
        </Button>
      </div>
      <div ref={frame} className="min-h-0 flex-1">
        <IFrame
          key={app.builtAt}
          src={embeddedOf(app)}
          title={app.name}
          className="size-full"
        />
      </div>
    </div>
  );
}
