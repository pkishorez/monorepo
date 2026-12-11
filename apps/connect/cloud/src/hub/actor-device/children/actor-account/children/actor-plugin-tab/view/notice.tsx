import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { ComponentProps } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';

export function Notice({
  headline,
  tone,
  onComputers,
}: {
  readonly headline: string;
  readonly tone: ComponentProps<typeof StatusDot>['tone'];
  readonly onComputers: () => void;
}) {
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-2 border-t-(length:--hairline) border-border bg-background py-1.5 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]"
    >
      <StatusDot tone={tone} />
      <p className="min-w-0 flex-1 truncate text-caption text-muted-foreground">
        {headline}
      </p>
      <Button variant="ghost" size="sm" onClick={onComputers}>
        Computers
      </Button>
    </div>
  );
}
