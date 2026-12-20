import { PlayIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { cn } from '@kestack/web-platform/ui/foundations';
import { draftOf, quickOf, valueOf } from '../../shared/index.ts';
import type { Input, Problem } from '../../shared/index.ts';
import { Fields } from './fields.tsx';

interface Runnable {
  readonly id: string;
  readonly label: string;
  readonly description: string | null;
  readonly input: Input;
  readonly can: boolean;
  readonly why?: string | null;
}

function Asking({
  action,
  onRun,
}: {
  readonly action: Runnable;
  readonly onRun: (value: unknown) => void;
}) {
  const [draft, setDraft] = useState(() => draftOf(action.input));
  const [problems, setProblems] = useState<ReadonlyArray<Problem>>([]);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const built = valueOf(action.input, draft);
        if (built._tag === 'Unbuilt') setProblems(built.problems);
        else onRun(built.value);
      }}
    >
      <DialogBar>
        <DialogTitle className="min-w-0 text-balance">
          {action.label}
        </DialogTitle>
        <Button type="submit" size="sm">
          Send
        </Button>
      </DialogBar>
      {action.description !== null && (
        <DialogDescription>{action.description}</DialogDescription>
      )}
      <Fields
        input={action.input}
        draft={draft}
        problems={problems}
        onDraft={(next) => {
          setDraft(next);
          setProblems([]);
        }}
      />
    </form>
  );
}

function Said({
  action,
  described,
}: {
  readonly action: Runnable;
  readonly described: string;
}) {
  return (
    <span className="flex min-w-0 flex-1 basis-40 flex-col">
      <span className="text-control text-pretty">{action.label}</span>
      <span
        id={described}
        className="text-caption text-pretty text-muted-foreground empty:hidden"
      >
        {action.description}
      </span>
      {action.why && (
        <span className="text-caption text-muted-foreground">{action.why}</span>
      )}
    </span>
  );
}

const ROW = 'flex min-h-14 w-full items-center gap-x-3 gap-y-2 px-4 py-2.5';

function Action({
  action,
  whole,
  onRun,
  onAsk,
}: {
  readonly action: Runnable;
  readonly whole: boolean;
  readonly onRun: (value: unknown) => void;
  readonly onAsk: () => void;
}) {
  const described = useId();
  const quick = quickOf(action.input);
  if (whole && quick.kind === 'now')
    return (
      <li>
        <button
          type="button"
          disabled={!action.can}
          aria-label={action.label}
          aria-describedby={described}
          onClick={() => onRun({})}
          className={cn(
            ROW,
            'touch-manipulation text-left outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring enabled:active:bg-foreground/6 disabled:opacity-50 pointer-fine:enabled:hover:bg-foreground/4',
          )}
        >
          <Said action={action} described={described} />
          <PlayIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
        </button>
      </li>
    );
  return (
    <li
      aria-describedby={described}
      className={cn(ROW, 'flex-wrap', !action.can && 'opacity-60')}
    >
      <Said action={action} described={described} />
      <span className="flex shrink-0 flex-wrap justify-end gap-1">
        {quick.kind === 'now' && (
          <Button
            size="sm"
            variant="secondary"
            disabled={!action.can}
            aria-label={`Send ${action.label}`}
            onClick={() => onRun({})}
          >
            Send
          </Button>
        )}
        {quick.kind === 'pick' &&
          quick.picks.map((pick) => (
            <Button
              key={pick.label}
              size="sm"
              variant="secondary"
              disabled={!action.can}
              aria-label={`${action.label}: ${pick.label}`}
              className="font-mono"
              onClick={() => onRun(pick.value)}
            >
              {pick.label}
            </Button>
          ))}
        {quick.kind === 'ask' && (
          <Button
            size="sm"
            variant="secondary"
            disabled={!action.can}
            aria-label={`${action.label}…`}
            onClick={onAsk}
          >
            Send…
          </Button>
        )}
      </span>
    </li>
  );
}

export function Actions({
  name,
  title = null,
  problem = null,
  actions,
  whole = false,
  framed = true,
  onRun,
}: {
  readonly name: string;
  readonly title?: string | null;
  readonly problem?: string | null;
  readonly actions: ReadonlyArray<Runnable>;
  readonly whole?: boolean;
  readonly framed?: boolean;
  readonly onRun: (id: string, value: unknown) => void;
}) {
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const asked = actions.find(({ id }) => id === asking);
  return (
    <section
      ref={setLayer}
      aria-label={title === null ? `Actions of ${name}` : `${title}: ${name}`}
      className="flex flex-col gap-2"
    >
      {title !== null && (
        <h3
          className={cn(
            'text-caption text-muted-foreground',
            framed ? 'px-1' : 'px-4',
          )}
        >
          {title}
        </h3>
      )}
      {problem !== null && (
        <p
          role="alert"
          className={cn(
            'text-caption text-destructive',
            framed ? 'px-1' : 'px-4',
          )}
        >
          {problem}
        </p>
      )}
      <ul
        className={cn(
          'flex flex-col divide-y divide-border',
          framed && 'overflow-hidden rounded-card ring-1 ring-border',
        )}
      >
        {actions.map((action) => (
          <Action
            key={action.id}
            action={action}
            whole={whole}
            onRun={(value) => onRun(action.id, value)}
            onAsk={() => {
              setAsking(action.id);
              setShown(true);
            }}
          />
        ))}
      </ul>
      <Dialog
        phone="top"
        open={shown && asked !== undefined}
        onOpenChange={setShown}
      >
        <DialogContent container={layer}>
          {asked !== undefined && (
            <Asking
              key={asked.id}
              action={asked}
              onRun={(value) => {
                setShown(false);
                onRun(asked.id, value);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
