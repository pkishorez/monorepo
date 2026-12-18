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
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onChoose(folder);
          }}
        >
          <DialogBar>
            <DialogTitle>Start an app</DialogTitle>
            <Button type="submit" disabled={folder.trim() === ''}>
              Start
            </Button>
          </DialogBar>
          <DialogDescription>
            It is built in fake mode, with the build:fake script in its
            package.json.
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
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}
