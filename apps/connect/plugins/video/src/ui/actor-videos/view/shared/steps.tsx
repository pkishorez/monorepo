import type { ReactNode } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { Mark } from '../../logic/shared/index.ts';

export type StepRowProps = {
  readonly mark: Mark;
  readonly title: ReactNode;
  readonly detail?: ReactNode;
  readonly action?: ReactNode;
};

const DETAIL_TONE: Partial<Record<Mark, string>> = {
  warning: 'text-stale-foreground',
  failed: 'text-failed-foreground',
};

function MarkOf({ mark }: { readonly mark: Mark }) {
  switch (mark) {
    case 'done':
      return <CheckIcon aria-hidden className="size-4 text-foreground" />;
    case 'failed':
      return <XIcon aria-hidden className="size-4 text-failed-foreground" />;
    case 'running':
      return <StatusDot tone="busy" />;
    default:
      return <StatusDot tone="idle" />;
  }
}

export function Steps({
  label,
  children,
  className,
}: {
  readonly label: string;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <ol aria-label={label} className={cn('flex flex-col', className)}>
      {children}
    </ol>
  );
}

export function StepRow({ mark, title, detail, action }: StepRowProps) {
  const tone = DETAIL_TONE[mark];
  const said = tone === undefined ? null : (detail ?? null);
  return (
    <li
      aria-current={mark === 'running' ? 'step' : undefined}
      className="flex flex-col py-1.5"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-4 shrink-0 items-center justify-center">
          <MarkOf mark={mark} />
        </span>
        <span
          className={cn(
            'min-w-0 text-label',
            mark === 'pending' || mark === 'waiting'
              ? 'text-muted-foreground'
              : 'text-foreground',
          )}
        >
          {title}
        </span>
      </span>
      {said !== null && (
        <span className={cn('pl-7 text-caption text-pretty break-words', tone)}>
          {said}
        </span>
      )}
      {action}
    </li>
  );
}
