import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { Instance } from '../../../logic/shared/index.ts';
import { shownOf, toneOf } from '../../../logic/shared/index.ts';

export function InstanceChip({
  instance,
  stale,
}: {
  readonly instance: Instance;
  readonly stale: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
      <StatusDot tone={toneOf(shownOf(instance))} stale={stale} />
      <span className="font-mono">
        {instance.plugin}/{instance.name}
      </span>
    </span>
  );
}
