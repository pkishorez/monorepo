import { RotateCwIcon } from 'lucide-react';

const PRESS =
  'relative flex shrink-0 items-center gap-1 rounded-full font-medium outline-none touch-manipulation select-none [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:opacity-60 disabled:opacity-50';

export function NotSaved({
  text,
  about,
  online,
  onRetry,
}: {
  readonly text: string;
  readonly about: string;
  readonly online: boolean;
  readonly onRetry: (() => void) | null;
}) {
  return (
    <span
      role="alert"
      className="flex min-w-0 items-center gap-1.5 text-caption text-(--failed-foreground,var(--destructive))"
    >
      <span className="truncate">{text}</span>
      {onRetry !== null && (
        <>
          <span aria-hidden>·</span>
          <button
            type="button"
            disabled={!online}
            aria-label={`Try “${about}” again`}
            onClick={onRetry}
            className={PRESS}
          >
            <RotateCwIcon aria-hidden className="size-3" strokeWidth={2.5} />
            Try again
          </button>
        </>
      )}
    </span>
  );
}
