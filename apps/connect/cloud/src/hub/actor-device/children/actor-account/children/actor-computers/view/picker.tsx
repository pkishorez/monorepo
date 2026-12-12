import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon, PlusIcon } from 'lucide-react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ComputerRow } from '../logic/shared/index.ts';
import type { Opening } from '../../../view/shared/index.ts';
import { Standing } from './standing.tsx';
import { TitleButton } from './title.tsx';

const PHONE = '(max-width: 640px) and (pointer: coarse)';

const watchPhone = (changed: () => void) => {
  const query = globalThis.matchMedia(PHONE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

const onPhone = () => globalThis.matchMedia(PHONE).matches;

const ROW =
  'flex w-full items-center gap-3 rounded-md px-2 text-left outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out hover:bg-foreground/5 active:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

const LEAD = 'flex size-4 shrink-0 items-center justify-center';

interface Choices {
  readonly computers: ReadonlyArray<ComputerRow>;
  readonly picked: string | null;
  readonly summary: string | null;
  readonly onPick: (computer: string | null) => void;
  readonly onConnect: () => void;
}

function Choice({
  lead,
  name,
  caption,
  chosen,
  dimmed = false,
  onPick,
}: {
  readonly lead: ReactNode;
  readonly name: string;
  readonly caption: ReactNode;
  readonly chosen: boolean;
  readonly dimmed?: boolean;
  readonly onPick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={chosen || undefined}
        onClick={onPick}
        className={cn(ROW, 'min-h-14 py-2', dimmed && 'opacity-50')}
      >
        <span className={LEAD}>{lead}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-control font-medium">
            {name}
          </span>
          <span className="block truncate text-caption text-muted-foreground tabular-nums">
            {caption}
          </span>
        </span>
        {chosen && (
          <CheckIcon
            aria-hidden
            strokeWidth={2.25}
            className="size-5 shrink-0"
          />
        )}
      </button>
    </li>
  );
}

function ChoiceList({
  computers,
  picked,
  summary,
  onPick,
  onConnect,
}: Choices) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <ul
        aria-label="Computers"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {summary !== null && (
          <Choice
            lead={null}
            name="All Computers"
            caption={summary}
            chosen={picked === null}
            onPick={() => onPick(null)}
          />
        )}
        {computers.map((computer) => (
          <Choice
            key={computer.id}
            lead={<StatusDot tone={computer.tone} />}
            name={computer.name}
            caption={<Standing computer={computer} />}
            chosen={computer.id === picked}
            dimmed={computer.removing}
            onPick={() => onPick(computer.id)}
          />
        ))}
      </ul>
      <div className="shrink-0 border-t-(length:--hairline) border-border pt-1.5">
        <button
          type="button"
          onClick={onConnect}
          className={cn(ROW, 'min-h-11 py-2 text-control')}
        >
          <span className={cn(LEAD, 'text-muted-foreground')}>
            <PlusIcon aria-hidden className="size-4" />
          </span>
          Connect another Computer
        </button>
      </div>
    </div>
  );
}

export function Picker({
  title,
  line,
  open,
  onOpenChange,
  ...choices
}: { readonly title: string; readonly line: ReactNode } & Opening & Choices) {
  const phone = useSyncExternalStore(watchPhone, onPhone, () => false);
  const trigger = <TitleButton title={title} line={line} />;
  if (phone)
    return (
      <Dialog phone="drawer" open={open} onOpenChange={onOpenChange}>
        <DialogTrigger render={trigger} />
        <DialogContent>
          <DialogTitle className="sr-only">Computers</DialogTitle>
          <div className="-mx-2 flex max-h-[min(28rem,70dvh)] flex-col">
            <ChoiceList {...choices} />
          </div>
        </DialogContent>
      </Dialog>
    );
  return (
    <Popover modal="trap-focus" open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        side="bottom"
        align="start"
        className="max-h-[min(28rem,var(--available-height))] w-80 gap-0 p-1.5"
      >
        <PopoverTitle className="sr-only">Computers</PopoverTitle>
        <ChoiceList {...choices} />
      </PopoverContent>
    </Popover>
  );
}
