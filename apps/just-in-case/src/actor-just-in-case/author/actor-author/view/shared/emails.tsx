import { useId, type ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { XIcon } from 'lucide-react';

export interface Chip {
  readonly email: string;
  readonly note?: string;
}

export function EmailsField({
  label,
  chips,
  chipsLabel,
  typed,
  refused,
  about,
  add = 'Add',
  onType,
  onAdd,
  onRemove,
}: {
  readonly label: string;
  readonly chips: ReadonlyArray<Chip>;
  readonly chipsLabel: string;
  readonly typed: string;
  readonly refused: string | null;
  readonly about: ReactNode;
  readonly add?: string;
  readonly onType: (typed: string) => void;
  readonly onAdd: (email: string) => void;
  readonly onRemove: (email: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input
          id={id}
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="name@example.com"
          value={typed}
          aria-invalid={refused !== null || undefined}
          aria-describedby={`${id}-about`}
          className="min-w-0 flex-1"
          onChange={(event) => onType(event.target.value)}
          onKeyDown={(event) => {
            if (
              (event.key === 'Enter' || event.key === ',') &&
              !event.metaKey &&
              !event.ctrlKey
            ) {
              event.preventDefault();
              if (typed.trim() !== '') onAdd(typed);
            }
            if (event.key === 'Backspace' && typed === '' && chips.length > 0)
              onRemove(chips[chips.length - 1]!.email);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={typed.trim() === ''}
          onClick={() => onAdd(typed)}
        >
          {add}
        </Button>
      </div>
      {refused === null ? (
        <FieldDescription id={`${id}-about`}>{about}</FieldDescription>
      ) : (
        <p
          id={`${id}-about`}
          role="alert"
          className="text-caption text-destructive"
        >
          {refused}
        </p>
      )}
      {chips.length > 0 && (
        <ul aria-label={chipsLabel} className="flex flex-wrap gap-1.5 pt-1">
          {chips.map(({ email, note }) => (
            <li
              key={email}
              className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-muted pr-1 pl-3 text-caption"
            >
              <span className="truncate">{email}</span>
              {note !== undefined && (
                <span className="shrink-0 text-muted-foreground">{note}</span>
              )}
              <button
                type="button"
                aria-label={`Stop sharing with ${email}`}
                className="relative -ml-1 grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-150 ease-out outline-none after:absolute after:-inset-2 hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-fine:after:hidden"
                onClick={() => onRemove(email)}
              >
                <XIcon aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}
