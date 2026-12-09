import { CircleAlertIcon, XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { attemptOf, type Write } from '../../logic/shared/index.ts';

export function Failure({
  write,
  onRetry,
  onDismiss,
  className,
}: {
  readonly write: Write;
  readonly onRetry: () => void;
  readonly onDismiss: () => void;
  readonly className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex animate-arrive items-start gap-2.5 rounded-lg bg-destructive/8 py-1.5 pr-1 pl-3 motion-reduce:animate-none',
        className,
      )}
    >
      <CircleAlertIcon
        aria-hidden
        className="mt-1.5 size-4 shrink-0 text-destructive"
      />
      <p className="min-w-0 flex-1 py-1 text-label text-pretty">
        {attemptOf(write.change)}{' '}
        <span className="text-muted-foreground">{write.reason}</span>
      </p>
      <Button variant="quiet" size="sm" onClick={onRetry}>
        Retry
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Dismiss"
        onClick={onDismiss}
      >
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}
