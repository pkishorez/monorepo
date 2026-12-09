import type { ReactNode } from 'react';
import { Dock } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { TITLE_MAX } from '@kestack/connect-plugin-todos/api';
import type { Place } from '../logic/shared/index.ts';

export function Composer({
  draft,
  adding,
  targets,
  target,
  reason,
  canAdd,
  onDraft,
  onTarget,
  onAdd,
}: {
  readonly draft: string;
  readonly adding: boolean;
  readonly targets: ReadonlyArray<Place>;
  readonly target: Place | null;
  readonly reason: ReactNode;
  readonly canAdd: boolean;
  readonly onDraft: (title: string) => void;
  readonly onTarget: (place: string) => void;
  readonly onAdd: () => void;
}) {
  const blocked = target === null;
  return (
    <Dock shortcut="n" reason={reason}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onAdd();
        }}
        className="flex min-w-0 flex-col gap-2 @xl/page:flex-row @xl/page:items-center"
      >
        {targets.length > 1 && target !== null && (
          <Select
            value={target.key}
            onValueChange={(value) => {
              if (typeof value === 'string') onTarget(value);
            }}
          >
            <SelectTrigger
              aria-label="Add to"
              className="w-full @xl/page:w-auto @xl/page:max-w-56"
            >
              <SelectValue>To {target.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {targets.map((place) => (
                <SelectItem key={place.key} value={place.key}>
                  {place.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            name="title"
            value={draft}
            onChange={(event) => onDraft(event.currentTarget.value)}
            aria-label={
              target === null ? 'New to-do' : `New to-do on ${target.label}`
            }
            placeholder={
              target !== null && targets.length === 1
                ? `Add a to-do on ${target.label}`
                : 'Add a to-do'
            }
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
        </div>
      </form>
    </Dock>
  );
}
