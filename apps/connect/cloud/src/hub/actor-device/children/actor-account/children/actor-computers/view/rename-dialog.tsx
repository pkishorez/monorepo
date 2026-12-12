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
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import type { Opened } from '../../../view/shared/index.ts';

export function RenameDialog({
  opened,
  name,
  reported,
  onRename,
}: {
  readonly opened: Opened;
  readonly name: string;
  readonly reported: string;
  readonly onRename: (displayName: string | null) => void;
}) {
  const [draft, setDraft] = useState(name);
  const chosen = draft.trim();
  return (
    <Dialog
      phone="top"
      open={opened.open}
      onOpenChange={(open: boolean) => opened.onOpenChange(open)}
    >
      <DialogContent initialFocus="input">
        <DialogTitle>Rename this Computer</DialogTitle>
        <DialogDescription>
          {`Only the Hub shows the new name. Leave it empty to use ${reported}, the name the Computer gives itself.`}
        </DialogDescription>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            onRename(chosen === '' || chosen === reported ? null : chosen);
            opened.onOpenChange(false);
          }}
        >
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input
              value={draft}
              placeholder={reported}
              maxLength={64}
              autoComplete="off"
              enterKeyHint="done"
              onValueChange={(value: string) => setDraft(value)}
            />
          </Field>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={chosen === name}>
              Rename
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
