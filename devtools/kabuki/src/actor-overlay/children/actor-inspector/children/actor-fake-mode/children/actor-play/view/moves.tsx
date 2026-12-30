import { ChevronRightIcon, PlayIcon, ZapIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { MoveGroup, MoveRow } from '../shape.ts';
import { Steps } from './steps.tsx';

const PRESS =
  'touch-manipulation outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring enabled:active:bg-foreground/6 pointer-fine:enabled:hover:bg-foreground/4';

const LEAD = 'grid size-8 shrink-0 place-items-center rounded-full';

interface Playable {
  readonly isBusy: boolean;
  readonly onPlay: (id: string) => void;
  readonly onStop: () => void;
}

function Row({
  move: { id, name, playing },
  lead,
  says,
  end,
  isBusy,
  onPlay,
  onStop,
}: Playable & {
  readonly move: MoveRow;
  readonly lead: ReactNode;
  readonly says: ReactNode;
  readonly end?: ReactNode;
}) {
  const isPlaying = playing !== null;
  const text = (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-control text-pretty">{name}</span>
      {isPlaying ? (
        <span
          role="status"
          title={playing}
          className="truncate text-caption text-muted-foreground tabular-nums"
        >
          {playing}
        </span>
      ) : (
        says
      )}
    </span>
  );
  if (isPlaying)
    return (
      <div className="flex min-h-row-2 items-center gap-3 px-3 py-2">
        <span className={LEAD}>
          <Spinner label="Playing" />
        </span>
        {text}
        <Button variant="secondary" size="sm" onClick={onStop}>
          Stop
        </Button>
      </div>
    );
  return (
    <div className="flex">
      <button
        type="button"
        aria-label={name}
        disabled={isBusy}
        onClick={() => onPlay(id)}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left disabled:opacity-50',
          PRESS,
        )}
      >
        {lead}
        {text}
      </button>
      {end}
    </div>
  );
}

function Flow({
  move,
  onFold,
  ...playable
}: Playable & {
  readonly move: MoveRow;
  readonly onFold: (id: string, isOpen: boolean) => void;
}) {
  const { id, name, about, length, playing, steps } = move;
  const isOpen = steps !== null;
  return (
    <li className="overflow-hidden rounded-card ring-1 ring-border">
      <Row
        {...playable}
        move={move}
        lead={
          <span className={cn(LEAD, 'bg-foreground/8')}>
            <PlayIcon aria-hidden className="ms-0.5 size-3.5 fill-current" />
          </span>
        }
        says={
          <span className="text-caption text-muted-foreground tabular-nums">
            {length}
          </span>
        }
        end={
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Hide' : 'Show'} the steps of ${name}`}
            onClick={() => onFold(id, !isOpen)}
            className={cn(
              'grid w-11 shrink-0 place-items-center text-muted-foreground',
              PRESS,
            )}
          >
            <ChevronRightIcon
              aria-hidden
              className={cn(
                'size-4 transition-transform duration-150 ease-out motion-reduce:transition-none',
                isOpen && 'rotate-90',
              )}
            />
          </button>
        }
      />
      {steps !== null && (
        <Steps
          name={name}
          about={about}
          steps={steps}
          isPlaying={playing !== null}
        />
      )}
    </li>
  );
}

function Event({ move, ...playable }: Playable & { readonly move: MoveRow }) {
  return (
    <li>
      <Row
        {...playable}
        move={move}
        lead={
          <span className={cn(LEAD, 'text-muted-foreground')}>
            <ZapIcon aria-hidden className="size-4" />
          </span>
        }
        says={
          move.about !== null && (
            <span className="text-caption text-pretty text-muted-foreground">
              {move.about}
            </span>
          )
        }
      />
    </li>
  );
}

function Section({
  title,
  about,
  end,
  groups,
  listClass,
  children,
}: {
  readonly title: string;
  readonly about: string;
  readonly end?: ReactNode;
  readonly groups: ReadonlyArray<MoveGroup>;
  readonly listClass: string;
  readonly children: (move: MoveRow) => ReactNode;
}) {
  if (groups.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <h3 className="text-label">{title}</h3>
          <p className="text-caption text-muted-foreground">{about}</p>
        </div>
        {end}
      </div>
      {groups.map((group) => (
        <div key={group.id} className="flex flex-col gap-1.5">
          {groups.length > 1 && (
            <h4 className="text-caption text-muted-foreground">
              {group.title}
            </h4>
          )}
          <ul aria-label={group.title} className={listClass}>
            {group.moves.map(children)}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function Moves({
  flows,
  events,
  speed,
  onFold,
  ...playable
}: Playable & {
  readonly flows: ReadonlyArray<MoveGroup>;
  readonly events: ReadonlyArray<MoveGroup>;
  readonly speed?: ReactNode;
  readonly onFold: (id: string, isOpen: boolean) => void;
}) {
  if (flows.length === 0 && events.length === 0)
    return (
      <p className="text-caption text-pretty text-muted-foreground">
        Nothing to play here. Use the app, and what can happen next shows here.
      </p>
    );
  return (
    <>
      <Section
        title="Flows"
        about="Step by step"
        end={speed}
        groups={flows}
        listClass="flex flex-col gap-2"
      >
        {(move) => (
          <Flow key={move.id} {...playable} move={move} onFold={onFold} />
        )}
      </Section>
      <Section
        title="Events"
        about="One thing, at once"
        groups={events}
        listClass="flex flex-col divide-y divide-border overflow-hidden rounded-card ring-1 ring-border"
      >
        {(move) => <Event key={move.id} {...playable} move={move} />}
      </Section>
    </>
  );
}
