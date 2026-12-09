import { ArrowUpIcon, PlusIcon } from 'lucide-react';
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useShortcut } from '@kestack/web-platform/ui/blocks/app-shell';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { TITLE_MAX } from '@kestack/connect-plugin-todos/api';
import type { Place } from '../logic/shared/index.ts';

const FIELD =
  'h-12 w-full min-w-0 rounded-full bg-foreground/[0.055] pr-14 pl-11 text-control text-foreground outline-none [-webkit-tap-highlight-color:transparent] placeholder:text-muted-foreground transition-[background-color,box-shadow] duration-150 ease-out focus:bg-background focus:shadow-[0_0_0_1px_var(--color-border),0_1px_3px_oklch(0_0_0/0.06)] disabled:cursor-not-allowed disabled:opacity-60 pointer-fine:h-11';

const SEND =
  'absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-primary text-primary-foreground outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[opacity,scale] duration-150 ease-out after:absolute after:-inset-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] disabled:cursor-default not-data-shown:pointer-events-none not-data-shown:scale-75 not-data-shown:opacity-0 motion-reduce:not-data-shown:scale-100 pointer-fine:size-8';

export function Composer({
  draft,
  adding,
  picked,
  reason,
  canAdd,
  onDraft,
  onAdd,
}: {
  readonly draft: string;
  readonly adding: boolean;
  readonly picked: Place | null;
  readonly reason: ReactNode;
  readonly canAdd: boolean;
  readonly onDraft: (title: string) => void;
  readonly onAdd: () => void;
}) {
  const blocked = picked === null || !picked.reachable;
  const field = useRef<HTMLInputElement>(null);
  useShortcut('n', () => field.current?.focus());
  const shown = adding || draft.trim() !== '';
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onAdd();
        }}
        className="relative flex min-w-0 items-center"
      >
        <PlusIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          ref={field}
          aria-keyshortcuts="n"
          name="title"
          type="text"
          value={draft}
          onChange={(event) => onDraft(event.currentTarget.value)}
          aria-label={
            picked === null
              ? 'New to-do'
              : `New to-do on ${picked.computer}, ${picked.name}`
          }
          placeholder="Add a to-do"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={TITLE_MAX}
          disabled={blocked}
          className={FIELD}
        />
        <button
          type="submit"
          aria-label="Add"
          data-shown={shown || undefined}
          aria-hidden={!shown || undefined}
          tabIndex={shown ? undefined : -1}
          disabled={!canAdd}
          onMouseDown={(event) => event.preventDefault()}
          className={SEND}
        >
          {adding ? (
            <Spinner aria-hidden />
          ) : (
            <ArrowUpIcon aria-hidden className="size-4.5" strokeWidth={2.5} />
          )}
        </button>
      </form>
      {reason !== null && reason !== undefined && reason !== false && (
        <p className="px-4 text-center text-caption text-pretty text-muted-foreground">
          {reason}
        </p>
      )}
    </>
  );
}
