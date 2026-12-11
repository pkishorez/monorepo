import { FolderPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import { FOLDER_MAX } from '../../../actions.ts';
import { foldersOf } from '../logic/shared/index.ts';
import type { Self } from './props.ts';

export function FolderChips({
  self,
  value,
  drafting = false,
  onPick,
}: {
  readonly self: Self;
  readonly value: string | null | undefined;
  readonly drafting?: boolean;
  readonly onPick: (folder: string | null) => void;
}) {
  const [naming, setNaming] = useState<string | null>(null);
  const known = foldersOf(self);
  const fresh =
    value != null &&
    !known.some((name) => name.toLowerCase() === value.toLowerCase());
  const make = () => {
    const name = naming?.trim() ?? '';
    setNaming(null);
    if (name !== '') onPick(name);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {[null, ...known, ...(fresh ? [value] : [])].map((name) => (
        <Button
          key={name ?? ''}
          variant={name === value ? 'primary' : 'secondary'}
          size="sm"
          aria-pressed={name === value}
          onClick={() => onPick(name)}
          className="max-w-full"
        >
          <span className="truncate">{name ?? 'Unsorted'}</span>
        </Button>
      ))}
      {naming === null ? (
        <Button variant="ghost" size="sm" onClick={() => setNaming('')}>
          <FolderPlusIcon aria-hidden /> New
        </Button>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            className="w-40"
            autoFocus
            autoComplete="off"
            aria-label="New folder’s name"
            placeholder="Folder name"
            maxLength={FOLDER_MAX}
            value={naming}
            enterKeyHint="done"
            onChange={(event) => setNaming(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              make();
            }}
            onBlur={drafting ? make : undefined}
          />
          <Button size="sm" disabled={naming.trim() === ''} onClick={make}>
            Add
          </Button>
        </div>
      )}
    </div>
  );
}
