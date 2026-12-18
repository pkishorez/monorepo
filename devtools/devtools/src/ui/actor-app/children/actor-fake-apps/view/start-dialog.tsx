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

export function StartDialog({
  open,
  onDismiss,
  onChoose,
}: {
  readonly open: boolean;
  readonly onDismiss: () => void;
  readonly onChoose: (folder: string) => void;
}) {
  const [folder, setFolder] = useState('');
  return (
    <Dialog
      phone="top"
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) onDismiss();
      }}
    >
      <DialogContent initialFocus="input">
        <DialogTitle>Start a Fake App</DialogTitle>
        <DialogDescription>
          The folder of an app whose package.json has a build:fake script.
        </DialogDescription>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            onChoose(folder);
          }}
        >
          <Field>
            <FieldLabel>Folder</FieldLabel>
            <Input
              value={folder}
              placeholder="/Users/ada/code/shop"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
              onValueChange={(value: string) => setFolder(value)}
            />
          </Field>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={folder.trim() === ''}>
              Start
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
