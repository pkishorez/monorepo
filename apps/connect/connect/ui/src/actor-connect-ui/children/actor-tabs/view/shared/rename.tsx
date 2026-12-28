import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';

const LONGEST_NAME = 60;

export function Rename({
  isOpen,
  title,
  name,
  onClose,
  onRename,
}: {
  readonly isOpen: boolean;
  readonly title: string;
  readonly name: string;
  readonly onClose: () => void;
  readonly onRename: (name: string) => void;
}) {
  return (
    <Dialog
      phone="top"
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <NameForm
          title={title}
          name={name}
          onDone={(typed) => {
            if (typed !== name) onRename(typed);
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function NameForm({
  title,
  name,
  onDone,
}: {
  readonly title: string;
  readonly name: string;
  readonly onDone: (name: string) => void;
}) {
  const [typed, setTyped] = useState(name);
  const isEmpty = typed.trim() === '';
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isEmpty) onDone(typed.trim());
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          value={typed}
          maxLength={LONGEST_NAME}
          autoComplete="off"
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </Field>
      <DialogActions>
        <Button type="submit" disabled={isEmpty}>
          Save name
        </Button>
      </DialogActions>
    </form>
  );
}
