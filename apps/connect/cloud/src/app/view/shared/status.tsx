import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
} from 'lucide-react';
import type { PluginStatus } from '../../logic/shared/index.ts';
import { describeStatus } from '../../logic/shared/index.ts';

export function StatusLine({
  status,
}: {
  readonly status: PluginStatus | null | undefined;
}) {
  const state = status?.state ?? null;
  const Icon =
    state === 'Ready'
      ? CircleCheckIcon
      : state === 'Failed'
        ? CircleAlertIcon
        : CircleDashedIcon;
  return (
    <span
      className={
        state === 'Ready'
          ? 'inline-flex min-w-0 items-center gap-1.5 text-positive'
          : state === 'Failed'
            ? 'inline-flex min-w-0 items-center gap-1.5 text-destructive'
            : state === null
              ? 'inline-flex min-w-0 items-center gap-1.5 text-muted-foreground'
              : 'inline-flex min-w-0 items-center gap-1.5 text-running'
      }
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">{describeStatus(status)}</span>
    </span>
  );
}

export function OnlineLine({
  online,
  seen,
}: {
  readonly online: boolean;
  readonly seen: number;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
      <span
        aria-hidden
        className={
          online
            ? 'size-2 rounded-full bg-positive'
            : 'size-2 rounded-full bg-muted-foreground/50'
        }
      />
      {online ? 'Online' : `Offline · seen ${seen} s ago`}
    </span>
  );
}
