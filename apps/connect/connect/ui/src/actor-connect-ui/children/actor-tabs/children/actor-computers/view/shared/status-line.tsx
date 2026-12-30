import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';

export function StatusLine({
  tone,
  line,
}: {
  readonly tone: StatusTone;
  readonly line: string;
}) {
  return (
    <span role="status" className="flex items-center gap-1.5">
      <StatusDot tone={tone} />
      <span className="truncate">{line}</span>
    </span>
  );
}
