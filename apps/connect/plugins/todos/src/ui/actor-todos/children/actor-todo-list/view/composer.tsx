import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useShortcut } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { TITLE_MAX } from '@kestack/connect-plugin-todos/api';
import type { Place } from '../logic/shared/index.ts';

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
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onAdd();
        }}
        className="flex min-w-0 items-center gap-2"
      >
        <Input
          ref={field}
          aria-keyshortcuts="n"
          name="title"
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
          className="min-w-0 flex-1"
        />
        <Button
          type="submit"
          disabled={!canAdd}
          onMouseDown={(event) => event.preventDefault()}
        >
          {adding && <Spinner aria-hidden />}
          Add
        </Button>
      </form>
      {reason !== null && reason !== undefined && reason !== false && (
        <p className="text-center text-caption text-pretty text-muted-foreground">
          {reason}
        </p>
      )}
    </>
  );
}
