import { CheckIcon } from 'lucide-react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Listed } from '../logic/shared/index.js';

const ROW = 'flex min-h-14 w-full items-center gap-3 py-2 text-left';

const PRESS =
  'rounded-md outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:opacity-60';

function Facts({
  computer,
  chosen,
}: {
  readonly computer: Listed;
  readonly chosen: boolean;
}) {
  return (
    <>
      <StatusDot tone={computer.tone} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-control">{computer.name}</span>
        <span className="block truncate text-caption text-muted-foreground">
          {computer.text}
        </span>
      </span>
      {chosen && (
        <CheckIcon aria-hidden strokeWidth={2.25} className="size-5 shrink-0" />
      )}
    </>
  );
}

function Row({
  computer,
  chosen,
  reloading,
  refused,
  onPick,
  onReload,
}: {
  readonly computer: Listed;
  readonly chosen: boolean;
  readonly reloading: boolean;
  readonly refused: string | null;
  readonly onPick: (() => void) | null;
  readonly onReload: () => void;
}) {
  const facts = <Facts computer={computer} chosen={chosen} />;
  return (
    <li className="border-b-(length:--hairline) border-border last:border-transparent">
      {onPick === null ? (
        <div className={ROW}>{facts}</div>
      ) : (
        <button
          type="button"
          aria-current={chosen || undefined}
          onClick={onPick}
          className={`${ROW} ${PRESS}`}
        >
          {facts}
        </button>
      )}
      {computer.standing === 'failed' && (
        <div className="flex flex-col items-start gap-2.5 pb-3 pl-5">
          {computer.why !== null && (
            <p className="text-caption text-pretty wrap-break-word whitespace-pre-line text-muted-foreground select-text">
              {computer.why}
            </p>
          )}
          <Button
            variant="secondary"
            size="sm"
            disabled={reloading}
            onClick={onReload}
          >
            {reloading ? 'Reloading…' : 'Reload'}
          </Button>
          {refused !== null && (
            <p
              role="alert"
              className="text-caption text-pretty wrap-break-word text-muted-foreground"
            >
              Couldn’t reload it. {refused}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function Computers({
  title,
  computers,
  chosen,
  reloading,
  refusedOn,
  onPick,
  onReload,
}: {
  readonly title: string;
  readonly computers: ReadonlyArray<Listed>;
  readonly chosen: string | null;
  readonly reloading: boolean;
  readonly refusedOn: (computer: string) => string | null;
  readonly onPick: ((computer: string) => void) | null;
  readonly onReload: (computer: string) => void;
}) {
  if (computers.length === 0)
    return (
      <p className="py-3 text-body text-pretty text-muted-foreground">
        {title} isn’t on any Computer yet.
      </p>
    );
  return (
    <ul aria-label={`Computers with ${title}`}>
      {computers.map((computer) => (
        <Row
          key={computer.id}
          computer={computer}
          chosen={computer.id === chosen}
          reloading={reloading}
          refused={refusedOn(computer.id)}
          onPick={onPick === null ? null : () => onPick(computer.id)}
          onReload={() => onReload(computer.id)}
        />
      ))}
    </ul>
  );
}
