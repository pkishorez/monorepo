import type { ReactNode } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';

const QUIET_CLASS = 'rounded-full text-muted-foreground';

export function Top({
  children,
  isOff,
  isStopping,
  onStop,
  onShrink,
}: {
  readonly children: ReactNode;
  readonly isOff: boolean;
  readonly isStopping: boolean;
  readonly onStop: (() => void) | null;
  readonly onShrink: () => void;
}) {
  return (
    <div className="flex h-12 items-center pt-1 pr-1.5 pl-5">
      <div className="flex min-w-0 flex-1 items-center gap-2 text-label text-muted-foreground">
        {children}
      </div>
      {onStop !== null && (
        <Button
          type="button"
          variant="quiet"
          size="sm"
          className={QUIET_CLASS}
          aria-label="Stop the Assistant"
          disabled={isOff}
          onClick={onStop}
        >
          {isStopping ? 'Stopping…' : 'Stop'}
        </Button>
      )}
      <Button
        type="button"
        variant="quiet"
        size="icon"
        className={QUIET_CLASS}
        aria-label="Make it small"
        disabled={isOff}
        onClick={onShrink}
      >
        <ChevronDownIcon aria-hidden className="size-5!" />
      </Button>
    </div>
  );
}
