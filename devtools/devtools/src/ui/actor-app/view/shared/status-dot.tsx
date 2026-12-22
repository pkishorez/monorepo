import { cn } from '@kestack/web-platform/ui/foundations';
import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';

const DOT: Record<KabukiSessionSummary['status'], string> = {
  Connected: 'bg-(--status-ready)',
  Reconnecting: 'bg-(--status-busy) motion-safe:animate-pulse',
};

export function StatusDot({
  status,
  className,
}: {
  readonly status: KabukiSessionSummary['status'];
  readonly className: string;
}) {
  return (
    <span
      aria-hidden
      className={cn('shrink-0 rounded-full', DOT[status], className)}
    />
  );
}
