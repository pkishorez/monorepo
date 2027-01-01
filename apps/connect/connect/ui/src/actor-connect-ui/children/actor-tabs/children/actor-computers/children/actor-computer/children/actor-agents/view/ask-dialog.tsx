import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';

interface Asked {
  readonly title: string;
  readonly line: string;
  readonly field: string;
  readonly isSecret?: boolean;
  readonly onDone: (typed: string) => void;
}

export function AskDialog({
  isOpen,
  onClose,
  ...asked
}: Asked & { readonly isOpen: boolean; readonly onClose: () => void }) {
  return (
    <Dialog
      phone="top"
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <AskForm {...asked} />
      </DialogContent>
    </Dialog>
  );
}

function AskForm({ title, line, field, isSecret = false, onDone }: Asked) {
  const [typed, setTyped] = useState('');
  const given = typed.trim();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (given !== '') onDone(given);
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{line}</DialogDescription>
      <Field>
        <FieldLabel>{field}</FieldLabel>
        <Input
          type={isSecret ? 'password' : 'text'}
          value={typed}
          autoComplete={isSecret ? 'off' : 'one-time-code'}
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </Field>
      <DialogActions>
        <Button type="submit" disabled={given === ''}>
          Sign in
        </Button>
      </DialogActions>
    </form>
  );
}
