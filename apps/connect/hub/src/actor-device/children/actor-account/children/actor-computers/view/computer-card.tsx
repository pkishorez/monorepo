import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import { useId } from 'react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import {
  type AppRow,
  type ComputerRow,
  type Need,
  needOf,
  type Section,
} from '../logic/shared/index.ts';
import { Failure, Glyph } from '../../../view/shared/index.ts';
import { StandingLine } from './standing.tsx';

export interface CardActing {
  readonly onPick: (computer: string) => void;
  readonly onOpen: (computer: string, plugin: string) => void;
  readonly onAdd: (computer: string) => void;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}

const PRESS =
  'outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

const TILE =
  'relative grid size-12 place-items-center rounded-surface [&_svg]:size-5.5';

const APP =
  'group flex w-16 flex-col items-center gap-1.5 rounded-surface py-1 transition-[opacity,scale] duration-150 ease-out active:scale-97 motion-reduce:active:scale-100';

const LABEL = 'w-full truncate text-center text-caption text-muted-foreground';

function App({
  app,
  faded,
  onOpen,
}: {
  readonly app: AppRow;
  readonly faded: boolean;
  readonly onOpen: () => void;
}) {
  return (
    <li className="shrink-0">
      <button
        type="button"
        aria-label={`${app.title}, ${app.line}`}
        onClick={onOpen}
        className={cn(APP, PRESS, (faded || app.removing) && 'opacity-50')}
      >
        <span className={cn(TILE, 'bg-muted group-hover:bg-accent')}>
          <Glyph plugin={app.plugin} title={app.title} />
          {app.tone !== 'ready' && !faded && (
            <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-background">
              <StatusDot tone={app.tone} size="large" />
            </span>
          )}
        </span>
        <span className={LABEL}>{app.title}</span>
      </button>
    </li>
  );
}

const ACT = { OpenApp: 'See why', OpenComputer: 'See how', Update: 'Update' };

function NeedLine({
  need,
  computer,
  onPick,
  onOpen,
  onChange,
}: { readonly need: Need; readonly computer: ComputerRow } & Pick<
  CardActing,
  'onPick' | 'onOpen' | 'onChange'
>) {
  const { act } = need;
  const updating = act._tag === 'Update' && computer.update?.updating === true;
  return (
    <div className="mx-4 flex min-h-13 items-center gap-2.5 border-t-(length:--hairline) border-border/70 py-1">
      <StatusDot tone={updating ? 'busy' : need.tone} />
      <p className="min-w-0 flex-1 text-label text-pretty">{need.line}</p>
      <Button
        variant="secondary"
        size="sm"
        disabled={act._tag === 'Update' && (updating || !computer.online)}
        aria-label={`${ACT[act._tag]}, ${need.line}, on ${computer.name}`}
        onClick={() =>
          act._tag === 'Update'
            ? onChange({ _tag: 'Update', computer: computer.id })
            : act._tag === 'OpenApp'
              ? onOpen(computer.id, act.plugin)
              : onPick(computer.id)
        }
      >
        {updating ? 'Updating…' : ACT[act._tag]}
      </Button>
    </div>
  );
}

export function ComputerCard({
  section: { computer, addable },
  ...acting
}: { readonly section: Section } & CardActing) {
  const heading = useId();
  const { apps, failure } = computer;
  const need = needOf(computer);
  return (
    <section
      aria-labelledby={heading}
      aria-busy={computer.removing || undefined}
      className={cn(
        'flex flex-col overflow-hidden rounded-card bg-foreground/[0.04] ring-1 ring-border/70 transition-opacity duration-200 ease-out ring-inset motion-reduce:transition-none',
        computer.removing && 'pointer-events-none opacity-50',
      )}
    >
      <button
        type="button"
        onClick={() => acting.onPick(computer.id)}
        className={cn(
          PRESS,
          'flex min-h-16 w-full items-center gap-3 rounded-card px-4 pt-3 pb-2 text-left transition-colors duration-150 ease-out hover:bg-foreground/[0.03] active:bg-foreground/[0.05]',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <h2 id={heading} className="truncate text-bar">
            {computer.name}
          </h2>
          <span className="flex min-w-0 text-caption text-muted-foreground">
            <StandingLine computer={computer} counted={false} />
          </span>
        </span>
        <ChevronRightIcon
          aria-hidden
          className="size-4.5 shrink-0 text-muted-foreground"
        />
      </button>
      {apps.length === 0 && !addable ? (
        <p className="px-4 pb-4 text-body text-muted-foreground">No apps yet</p>
      ) : (
        <ul
          aria-label={`Apps on ${computer.name}`}
          className="flex gap-1.5 overflow-x-auto overscroll-x-contain px-2 pt-1 pb-3 [scrollbar-width:none] pointer-fine:[scrollbar-width:thin]"
        >
          {apps.map((app) => (
            <App
              key={app.plugin}
              app={app}
              faded={!computer.usable}
              onOpen={() => acting.onOpen(computer.id, app.plugin)}
            />
          ))}
          {addable && (
            <li className="shrink-0">
              <button
                type="button"
                aria-label={`Add an app to ${computer.name}`}
                onClick={() => acting.onAdd(computer.id)}
                className={cn(APP, PRESS)}
              >
                <span
                  className={cn(
                    TILE,
                    'border border-dashed border-foreground/25 text-muted-foreground',
                  )}
                >
                  <PlusIcon aria-hidden />
                </span>
                <span className={LABEL}>Add</span>
              </button>
            </li>
          )}
        </ul>
      )}
      {failure !== null && (
        <Failure
          className="mx-3 mb-3"
          attempt={failure.attempt}
          reason={failure.reason}
          onRetry={() => acting.onChange(failure.change)}
          onDismiss={() => acting.onDismiss(failure.id)}
        />
      )}
      {need !== null && (
        <NeedLine need={need} computer={computer} {...acting} />
      )}
    </section>
  );
}
