import { useRef } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import { NAME_MAX } from '@kestack/connect-plugin-habits/api';

export function AddHabit({
  draft,
  onDraft,
  onAdd,
}: {
  readonly draft: string;
  readonly onDraft: (name: string) => void;
  readonly onAdd: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        field.current?.focus();
        onAdd();
      }}
      className="flex gap-2"
    >
      <Input
        ref={field}
        aria-label="New habit"
        placeholder="Add a habit"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={NAME_MAX}
        value={draft}
        onChange={(event) => onDraft(event.currentTarget.value)}
        className="min-w-0 flex-1"
      />
      <Button type="submit">Add habit</Button>
    </form>
  );
}
