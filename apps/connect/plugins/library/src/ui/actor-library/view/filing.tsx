import { FolderIcon, FolderPlusIcon, InboxIcon } from 'lucide-react';
import { useState } from 'react';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogBar,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { FOLDER_MAX } from '../../../actions.ts';
import {
  filingOf,
  foldersOf,
  holdersOf,
  isWritable,
  keyOf,
  removingOf,
  type Shown,
} from '../logic/shared/index.ts';
import { PickRow } from './pick-row.tsx';
import type { Self } from './props.ts';

export function Filing({ self }: { readonly self: Self }) {
  const { send } = self;
  const found = filingOf(self);
  const [kept, setKept] = useState(found);
  if (found !== null && (kept === null || keyOf(found) !== keyOf(kept)))
    setKept(found);
  const inside = (found ?? kept)?.folder ?? null;
  return (
    <Drawer
      open={found !== null && !self.model.naming}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'MoveClosed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Move to a folder</DrawerTitle>
        <DrawerDescription className="line-clamp-2">
          {kept?.title}
        </DrawerDescription>
        <List aria-label="Folders">
          {[null, ...foldersOf(self)].map((folder) => (
            <ListItem key={folder ?? ''}>
              <PickRow
                title={folder ?? 'Unsorted'}
                icon={
                  folder === null ? (
                    <InboxIcon aria-hidden />
                  ) : (
                    <FolderIcon aria-hidden />
                  )
                }
                picked={inside?.toLowerCase() === folder?.toLowerCase()}
                disabled={found === null}
                onPick={() => {
                  if (found !== null)
                    send({
                      _tag: 'Moved',
                      computer: found.computer,
                      id: found.id,
                      folder,
                    });
                }}
              />
            </ListItem>
          ))}
          <ListItem>
            <button
              type="button"
              onClick={() => send({ _tag: 'NamingOpened' })}
              className={rowClass()}
            >
              <FolderPlusIcon aria-hidden />
              <ListText>
                <ListTitle>New folder…</ListTitle>
              </ListText>
            </button>
          </ListItem>
        </List>
      </DrawerContent>
    </Drawer>
  );
}

function NameForm({ self }: { readonly self: Self }) {
  const [name, setName] = useState('');
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const { filing } = self.model;
        if (name.trim() !== '' && filing !== null)
          self.send({ _tag: 'Moved', ...filing, folder: name });
      }}
    >
      <DialogBar>
        <DialogTitle>New folder</DialogTitle>
        <Button type="submit" disabled={name.trim() === ''}>
          Move
        </Button>
      </DialogBar>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          autoComplete="off"
          enterKeyHint="done"
          maxLength={FOLDER_MAX}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
      </Field>
    </form>
  );
}

export function Naming({ self }: { readonly self: Self }) {
  return (
    <Dialog
      phone="top"
      open={filingOf(self) !== null && self.model.naming}
      onOpenChange={(open) => {
        if (!open) self.send({ _tag: 'MoveClosed' });
      }}
    >
      <DialogContent initialFocus="input">
        <NameForm self={self} />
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
        if (name.trim() !== '')
          self.send({ _tag: 'FolderRenamed', from, to: name });
      }}
    >
      <DialogBar>
        <DialogTitle>Rename the folder</DialogTitle>
        <Button
          type="submit"
          disabled={name.trim() === '' || away.length === holders.length}
        >
          Save
        </Button>
      </DialogBar>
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
  const { renaming } = self.model;
  const [kept, setKept] = useState(renaming);
  if (renaming !== null && renaming !== kept) setKept(renaming);
  return (
    <Dialog
      phone="top"
      open={renaming !== null}
      onOpenChange={(open) => {
        if (!open) self.send({ _tag: 'RenameClosed' });
      }}
    >
      <DialogContent initialFocus="input">
        {kept !== null && <RenameForm key={kept} self={self} from={kept} />}
      </DialogContent>
    </Dialog>
  );
}
