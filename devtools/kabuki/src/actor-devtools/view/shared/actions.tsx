import { ChevronRightIcon, PlayIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { draftOf, isBare, valueOf } from '../../logic/shared/index.ts';
import type { Input, Problem } from '../../logic/shared/index.ts';
import { Fields } from './fields.tsx';

interface Runnable {
  readonly id: string;
  readonly label: string;
  readonly description: string | null;
  readonly input: Input;
  readonly can: boolean;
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
          Run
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

function Action({
  action,
  onPress,
}: {
  readonly action: Runnable;
  readonly onPress: () => void;
}) {
  const described = useId();
  const bare = isBare(action.input);
  const Icon = bare ? PlayIcon : ChevronRightIcon;
  return (
    <li>
      <button
        type="button"
        disabled={!action.can}
        aria-label={`${action.label}${bare ? '' : '…'}`}
        aria-describedby={described}
        onClick={onPress}
        className="flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-control bg-foreground/4 px-3 py-2 text-left outline-offset-2 transition-[background-color,opacity,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring enabled:active:bg-foreground/8 disabled:bg-transparent disabled:opacity-50 disabled:inset-ring disabled:inset-ring-border motion-safe:enabled:active:scale-[0.99] pointer-fine:enabled:hover:bg-foreground/8"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-control">{action.label}</span>
          <span
            id={described}
            className="line-clamp-2 text-caption text-muted-foreground empty:hidden"
          >
            {action.description}
          </span>
        </span>
        {action.can ? (
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        ) : (
          <span className="shrink-0 text-caption">Not now</span>
        )}
      </button>
    </li>
  );
}

export function Actions({
  name,
  problem,
  actions,
  onRun,
}: {
  readonly name: string;
  readonly problem: string | null;
  readonly actions: ReadonlyArray<Runnable>;
  readonly onRun: (id: string, value: unknown) => void;
}) {
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const asked = actions.find(({ id }) => id === asking);
  return (
    <section
      ref={setLayer}
      aria-label={`Actions of ${name}`}
      className="flex flex-col gap-2"
    >
      {problem !== null && (
        <p role="alert" className="text-caption text-destructive">
          {problem}
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {actions.map((action) => (
          <Action
            key={action.id}
            action={action}
            onPress={() => {
              if (isBare(action.input)) return onRun(action.id, {});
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
