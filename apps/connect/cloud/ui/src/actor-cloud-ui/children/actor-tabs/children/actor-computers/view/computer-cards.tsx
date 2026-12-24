import { useId } from 'react';
import { ChevronRightIcon, PlayIcon, SquareIcon } from 'lucide-react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Computer } from '../../../../../../replica/index.ts';
import { computersSeen } from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import {
  appTone,
  computerLine,
  computerTone,
  yourApps,
} from '../../../shared/index.ts';
import { AppIcon } from '../../../view/shared/index.ts';

const PRESS_CLASS =
  'outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export function ComputerCards({
  known,
  connections,
  onChange,
  onOpen,
  onGo,
}: {
  readonly known: Known;
  readonly connections: Connections;
  readonly onChange: (computerId: string, to: 'Running' | 'Stopped') => void;
  readonly onOpen: (computerId: string) => void;
  readonly onGo: (app: string) => void;
}) {
  return (
    <ul aria-label="Computers" className="flex flex-col gap-3">
      {computersSeen(known).map((computer) => (
        <li key={computer.computerId}>
          <ComputerCard
            known={known}
            connections={connections}
            computer={computer}
            onChange={(to) => onChange(computer.computerId, to)}
            onOpen={() => onOpen(computer.computerId)}
            onGo={onGo}
          />
        </li>
      ))}
    </ul>
  );
}

function ComputerCard({
  known,
  connections,
  computer,
  onChange,
  onOpen,
  onGo,
}: {
  readonly known: Known;
  readonly connections: Connections;
  readonly computer: Computer;
  readonly onChange: (to: 'Running' | 'Stopped') => void;
  readonly onOpen: () => void;
  readonly onGo: (app: string) => void;
}) {
  const heading = useId();
  const { name, status } = computer;
  const running = yourApps(known).filter(({ id }) =>
    computer.apps.some((app) => app.id === id && app.state === 'Running'),
  );
  return (
    <section
      aria-labelledby={heading}
      className="overflow-hidden rounded-card bg-foreground/5"
    >
      <ContextMenu
        label={name}
        items={
          status._tag === 'Stopped' ? (
            <MenuItem onClick={() => onChange('Running')}>
              <PlayIcon aria-hidden /> Start this Computer
            </MenuItem>
          ) : (
            <MenuItem onClick={() => onChange('Stopped')}>
              <SquareIcon aria-hidden /> Stop this Computer
            </MenuItem>
          )
        }
      >
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            PRESS_CLASS,
            'flex w-full items-center gap-3 rounded-card px-4 pt-4 pb-3 text-left transition-colors duration-150 ease-out active:bg-foreground/5 pointer-fine:hover:bg-foreground/3',
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span id={heading} className="truncate text-bar">
              {name}
            </span>
            <span className="flex min-w-0 items-center gap-2 text-caption text-muted-foreground">
              <StatusDot tone={computerTone(known, connections, computer)} />
              <span className="truncate">
                {computerLine(known, connections, computer)}
              </span>
            </span>
          </span>
          <ChevronRightIcon
            aria-hidden
            className="size-4.5 shrink-0 text-muted-foreground"
          />
        </button>
      </ContextMenu>
      {running.length === 0 ? (
        <p className="px-4 pb-4 text-label font-normal text-muted-foreground">
          No Apps on it yet
        </p>
      ) : (
        <ul
          aria-label={`Apps on ${name}`}
          className="flex gap-1 overflow-x-auto overscroll-x-contain px-2 pb-3 [scrollbar-width:none]"
        >
          {running.map((app) => (
            <li key={app.id} className="shrink-0">
              <AppTile
                name={app.name}
                icon={app.icon}
                computer={name}
                tone={appTone(connections, computer, app.id)}
                onGo={() => onGo(app.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AppTile({
  name,
  icon,
  computer,
  tone,
  onGo,
}: {
  readonly name: string;
  readonly icon: string;
  readonly computer: string;
  readonly tone: StatusTone;
  readonly onGo: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${name} on ${computer}`}
      onClick={onGo}
      className={cn(
        PRESS_CLASS,
        'group flex w-19 flex-col items-center gap-1.5 rounded-control py-1 transition-[opacity,scale] duration-150 ease-out active:scale-97 motion-reduce:active:scale-100',
        tone === 'idle' && 'opacity-50',
      )}
    >
      <span className="relative grid size-14 place-items-center rounded-card bg-foreground/7 transition-colors duration-150 ease-out pointer-fine:group-hover:bg-foreground/10 [&_svg]:size-6">
        <AppIcon icon={icon} />
        {(tone === 'busy' || tone === 'failed') && (
          <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-background">
            <StatusDot tone={tone} size="large" />
          </span>
        )}
      </span>
      <span className="w-full truncate text-center text-caption text-muted-foreground">
        {name}
      </span>
    </button>
  );
}
