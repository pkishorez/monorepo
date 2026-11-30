import type { PluginStatus } from '../../logic/shared/index.ts';
import { describeStatus } from '../../logic/shared/index.ts';

function Dot({ tone }: { readonly tone: 'on' | 'off' | 'busy' | 'bad' }) {
  return (
    <span
      aria-hidden
      className={
        tone === 'on'
          ? 'size-2 shrink-0 rounded-full bg-primary'
          : tone === 'bad'
            ? 'size-2 shrink-0 rounded-full bg-destructive'
            : tone === 'busy'
              ? 'size-2 shrink-0 rounded-full bg-muted-foreground motion-safe:animate-pulse'
              : 'size-2 shrink-0 rounded-full border border-muted-foreground'
      }
    />
  );
}

export function StatusLine({
  status,
}: {
  readonly status: PluginStatus | null | undefined;
}) {
  const state = status?._tag ?? null;
  return (
    <span
      className={
        state === 'Failed'
          ? 'inline-flex min-w-0 items-center gap-2 text-caption text-destructive'
          : 'inline-flex min-w-0 items-center gap-2 text-caption text-muted-foreground'
      }
    >
      <Dot
        tone={
          state === 'Ready'
            ? 'on'
            : state === 'Failed'
              ? 'bad'
              : state === null || state === 'Stopped'
                ? 'off'
                : 'busy'
        }
      />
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
    <span className="inline-flex items-center gap-2 text-caption text-muted-foreground tabular-nums">
      <Dot tone={online ? 'on' : 'off'} />
      {online ? 'Online' : `Offline · seen ${seen} s ago`}
    </span>
  );
}
