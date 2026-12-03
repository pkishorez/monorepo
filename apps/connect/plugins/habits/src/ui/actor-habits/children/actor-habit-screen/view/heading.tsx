import { ArrowLeftIcon, PencilIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { NAME_MAX } from '@kestack/connect-plugin-habits/api';

export function Heading({
  name,
  editing,
  onBack,
  onOpen,
  onType,
  onCancel,
  onSave,
}: {
  readonly name: string;
  readonly editing: string | null;
  readonly onBack: () => void;
  readonly onOpen: () => void;
  readonly onType: (name: string) => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}) {
  return (
    <header className="flex flex-col gap-4">
      <Button
        variant="ghost"
        size="icon"
        flush="start"
        aria-label="Back to habits"
        onClick={onBack}
      >
        <ArrowLeftIcon aria-hidden />
      </Button>
      {editing === null ? (
        <div className="flex items-start gap-2">
          <h1 className="min-w-0 flex-1 text-screen break-words">{name}</h1>
          <Button
            variant="ghost"
            size="icon"
            flush="end"
            aria-label="Rename"
            onClick={onOpen}
          >
            <PencilIcon aria-hidden />
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onCancel();
          }}
          className="flex flex-col gap-4"
        >
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input
              autoFocus
              autoComplete="off"
              enterKeyHint="done"
              maxLength={NAME_MAX}
              value={editing}
              onChange={(event) => onType(event.currentTarget.value)}
            />
          </Field>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit">Save name</Button>
          </div>
        </form>
      )}
    </header>
  );
}
