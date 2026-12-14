import { CircleAlertIcon, XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Failure({
  attempt,
  reason,
  onRetry,
  onDismiss,
  className,
}: {
  readonly attempt: string;
  readonly reason: string;
  readonly onRetry?: () => void;
  readonly onDismiss?: () => void;
  readonly className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex animate-arrive items-start gap-2.5 rounded-lg bg-failed-surface py-1.5 pr-1 pl-3 ring-1 ring-failed-border motion-reduce:animate-none',
        className,
      )}
    >
      <CircleAlertIcon
        aria-hidden
        className="mt-1.5 size-4 shrink-0 text-failed-foreground"
      />
      <p className="min-w-0 flex-1 py-1 text-label text-pretty">
        <span className="text-failed-foreground">{attempt}</span>{' '}
        <span className="text-muted-foreground">{reason}</span>
      </p>
      {onRetry !== undefined && (
        <Button variant="quiet" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
      {onDismiss !== undefined && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          <XIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}
