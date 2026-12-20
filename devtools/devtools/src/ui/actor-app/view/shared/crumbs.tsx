import { cn } from '@kestack/web-platform/ui/foundations';

interface Crumb {
  readonly label: string;
  readonly onClick: () => void;
}

const PART =
  'inline-flex min-h-11 shrink-0 items-center rounded-control px-2 outline-none focus-visible:outline-2 focus-visible:outline-ring';

const ON_PHONE = 2;

export function Crumbs({
  parts,
  label,
}: {
  readonly parts: ReadonlyArray<Crumb>;
  readonly label: string;
}) {
  const hidden = Math.max(parts.length - ON_PHONE, 0);
  const above = parts[hidden - 1];
  return (
    <nav aria-label={label} className="min-w-0 flex-1">
      <ol className="-ml-2 flex min-w-0 items-center text-label font-normal text-muted-foreground">
        {above !== undefined && (
          <li className="flex items-center md:hidden">
            <button
              type="button"
              aria-label={`Up to ${above.label}`}
              className={cn(PART, 'hover:text-foreground')}
              onClick={above.onClick}
            >
              …
            </button>
            <span aria-hidden>/</span>
          </li>
        )}
        {parts.map((part, at) => {
          const last = at === parts.length - 1;
          return (
            <li
              key={at}
              className={cn(
                'flex min-w-0 items-center',
                at < hidden && 'max-md:hidden',
                last && 'shrink',
              )}
            >
              {last ? (
                <span
                  aria-current="page"
                  className={cn(
                    PART,
                    'min-w-0 shrink truncate text-foreground',
                  )}
                >
                  <span className="truncate">{part.label}</span>
                </span>
              ) : (
                <button
                  type="button"
                  className={cn(PART, 'hover:text-foreground')}
                  onClick={part.onClick}
                >
                  {part.label}
                </button>
              )}
              {!last && <span aria-hidden>/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
