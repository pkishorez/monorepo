import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';

export function StartDialog({
  open,
  adding,
  refused,
  onDismiss,
  onChoose,
}: {
  readonly open: boolean;
  readonly adding: boolean;
  readonly refused: string | null;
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
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!adding) onChoose(folder);
          }}
        >
          <DialogBar>
            <DialogTitle>Add an app</DialogTitle>
            <Button
              type="submit"
              disabled={folder.trim() === ''}
              aria-disabled={adding || undefined}
            >
              Add
            </Button>
          </DialogBar>
          <DialogDescription>
            It is built in fake mode, with the build:fake script in its
            package.json, and kept until you remove it.
          </DialogDescription>
          <Field>
            <FieldLabel>Folder of the app</FieldLabel>
            <Input
              value={folder}
              placeholder="/Users/ada/code/shop"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
              onValueChange={(value: string) => setFolder(value)}
            />
            {refused !== null && (
              <p
                role="alert"
                className="text-label font-normal text-destructive"
              >
                {refused}
              </p>
            )}
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}
