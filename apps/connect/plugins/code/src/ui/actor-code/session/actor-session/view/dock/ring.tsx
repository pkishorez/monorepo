import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';

const RADIUS = 7;

const AROUND = 2 * Math.PI * RADIUS;

const thousands = (tokens: number) =>
  tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens);

export function ContextRing({
  used,
  size,
}: {
  readonly used: number;
  readonly size: number | undefined;
}) {
  if (size === undefined || size <= 0) return null;
  const full = Math.min(1, used / size);
  const percent = Math.round(full * 100);
  const words = `${percent}% of the context used: ${thousands(used)} of ${thousands(size)} tokens`;
  const tone =
    full >= 0.9
      ? 'text-status-failed'
      : full >= 0.7
        ? 'text-status-busy'
        : 'text-muted-foreground';
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="img"
            aria-label={words}
            tabIndex={0}
            className="grid size-control-sm shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-ring"
          />
        }
      >
        <svg viewBox="0 0 18 18" aria-hidden className={`size-4.5 ${tone}`}>
          <circle
            cx="9"
            cy="9"
            r={RADIUS}
            fill="none"
            strokeWidth="2"
            className="stroke-border"
          />
          <circle
            cx="9"
            cy="9"
            r={RADIUS}
            fill="none"
            strokeWidth="2"
            stroke="currentColor"
            strokeLinecap="round"
            strokeDasharray={`${full * AROUND} ${AROUND}`}
            transform="rotate(-90 9 9)"
          />
        </svg>
      </TooltipTrigger>
      <TooltipContent>{words}</TooltipContent>
    </Tooltip>
  );
}
