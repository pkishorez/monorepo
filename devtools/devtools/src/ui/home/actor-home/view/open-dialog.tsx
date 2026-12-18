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
  FieldError,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';

export function OpenDialog({
  open,
  onOpenChange,
  opening,
  refusal,
  onOpen,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly opening: boolean;
  readonly refusal: string | null;
  readonly onOpen: (path: string) => void;
}) {
  const [path, setPath] = useState('');
  return (
    <Dialog phone="top" open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus="input">
        <DialogTitle>Open a project</DialogTitle>
        <DialogDescription>
          The folder of a git repository, or of any of its worktrees.
        </DialogDescription>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            onOpen(path);
          }}
        >
          <Field invalid={refusal !== null}>
            <FieldLabel>Folder</FieldLabel>
            <Input
              value={path}
              placeholder="/Users/ada/code/project"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              onValueChange={(value: string) => setPath(value)}
            />
            {refusal !== null && <FieldError>{refusal}</FieldError>}
          </Field>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={path.trim() === '' || opening}>
              {opening ? 'Opening…' : 'Open'}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
