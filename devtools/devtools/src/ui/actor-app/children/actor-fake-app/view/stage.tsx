import { ArrowUpRightIcon, RotateCwIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import { Input } from '@kestack/web-platform/ui/components/input';
import { addressOf, embeddedOf } from '../shared/index.js';

interface Reload {
  readonly count: number;
  readonly url: string | null;
}

export function Stage({
  app,
  at,
}: {
  readonly app: {
    readonly id: string;
    readonly name: string;
    readonly url: string;
    readonly builtAt: number;
  };
  readonly at: string | null;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<string | null>(null);
  const [reload, setReload] = useState<Reload>({ count: 0, url: null });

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
    <div className="flex size-full min-w-0 flex-col md:bg-muted/50 md:p-4">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background md:rounded-surface md:ring-1 md:ring-border">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b-(length:--hairline) border-border bg-card pr-2 pl-4 max-md:hidden">
          <div aria-hidden className="flex shrink-0 gap-1.5 pr-2">
            <span className="size-3 rounded-full bg-foreground/15" />
            <span className="size-3 rounded-full bg-foreground/15" />
            <span className="size-3 rounded-full bg-foreground/15" />
          </div>
          <Button
            size="icon-sm"
            variant="quiet"
            aria-label="Reload"
            onClick={() =>
              setReload(({ count }) => ({ count: count + 1, url: at }))
            }
          >
            <RotateCwIcon aria-hidden />
          </Button>
          <Input
            readOnly
            aria-label="Address"
            value={addressOf(app, at)}
            className="min-w-0 flex-1"
          />
          <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
            {size}
          </span>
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
            key={`${app.builtAt}:${reload.count}`}
            src={embeddedOf({ id: app.id, url: reload.url ?? app.url })}
            title={app.name}
            className="size-full"
          />
        </div>
      </div>
    </div>
  );
}
