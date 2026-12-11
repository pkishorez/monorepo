import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { FOLDER_MAX } from '../../../actions.ts';
import {
  filingOf,
  holdersOf,
  isWritable,
  removingOf,
  type Shown,
} from '../logic/shared/index.ts';
import { FolderChips } from './chips.tsx';
import type { Self } from './props.ts';

export function Filing({ self }: { readonly self: Self }) {
  const { send } = self;
  const found = filingOf(self);
  const [title, setTitle] = useState('');
  if (found !== null && found.title !== title) setTitle(found.title);
  return (
    <Dialog
      phone="top"
      open={found !== null}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'FilingClosed' });
      }}
    >
      <DialogContent>
        <DialogTitle>Done. Where should it go?</DialogTitle>
        <DialogDescription>{title}</DialogDescription>
        <FolderChips
          self={self}
          value={undefined}
          onPick={(folder) => send({ _tag: 'FolderPicked', folder })}
        />
        <div className="border-t-(length:--hairline) border-border pt-3">
          <Button
            variant="ghost"
            size="sm"
            flush="start"
            onClick={() => {
              if (found !== null)
                send({
                  _tag: 'RemoveAsked',
                  computer: found.computer,
                  id: found.id,
                });
            }}
          >
            <Trash2Icon aria-hidden /> Not worth keeping
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({
  self,
  from,
}: {
  readonly self: Self;
  readonly from: string;
}) {
  const [name, setName] = useState(from);
  const holders = holdersOf(self, from);
  const away = holders.filter(({ reachable }) => !reachable);
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() !== '') self.send({ _tag: 'FolderRenamed', to: name });
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <DialogTitle>Rename the folder</DialogTitle>
        <Button
          type="submit"
          disabled={name.trim() === '' || away.length === holders.length}
        >
          Save
        </Button>
      </div>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          autoComplete="off"
          enterKeyHint="done"
          maxLength={FOLDER_MAX}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        {away.length > 0 && (
          <FieldDescription>
            {`What ${away.map((computer) => computer.name).join(' and ')} keeps stays in ${from}, because it’s away.`}
          </FieldDescription>
        )}
      </Field>
    </form>
  );
}

const aboutDeleting = ({ title, computerName, kind }: Shown) =>
  `“${title}” is deleted from ${computerName}${kind === 'video' ? ', with its file' : ''}.`;

export function Remove({ self }: { readonly self: Self }) {
  const { send } = self;
  const found = removingOf(self);
  const [about, setAbout] = useState('');
  const says = found === null ? about : aboutDeleting(found);
  if (says !== about) setAbout(says);
  return (
    <Dialog
      phone="drawer"
      open={found !== null}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'RemoveClosed' });
      }}
    >
      <DialogContent>
        <DialogTitle>Delete this for good?</DialogTitle>
        <DialogDescription>{says}</DialogDescription>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={found === null || !isWritable(found)}
            onClick={() => {
              if (found !== null)
                send({
                  _tag: 'Removed',
                  computer: found.computer,
                  id: found.id,
                });
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

export function Rename({ self }: { readonly self: Self }) {
  const { place, renaming } = self.model;
  return (
    <Dialog
      phone="top"
      open={renaming && place !== null}
      onOpenChange={(open) => {
        if (!open) self.send({ _tag: 'RenameClosed' });
      }}
    >
      <DialogContent initialFocus="input">
        {place !== null && <RenameForm key={place} self={self} from={place} />}
      </DialogContent>
    </Dialog>
  );
}
