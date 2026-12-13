import { Redacted } from 'effect';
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
  FieldError,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import type { Opened } from '../../../../../../../view/shared/index.ts';

const NAME = /^[a-z][a-z0-9_]{0,31}$/;

export function KeyDialog({
  opened,
  computer,
  replacing,
  onSave,
}: {
  readonly opened: Opened;
  readonly computer: string;
  readonly replacing: { readonly name: string; readonly title: string } | null;
  readonly onSave: (name: string, value: Redacted.Redacted<string>) => void;
}) {
  const [name, setName] = useState(replacing?.name ?? '');
  const [value, setValue] = useState('');
  const chosen = name.trim();
  const named = NAME.test(chosen);
  const misnamed = chosen !== '' && !named;
  const ready = named && value.trim() !== '';
  return (
    <Dialog
      phone="top"
      open={opened.open}
      onOpenChange={(open: boolean) => opened.onOpenChange(open)}
    >
      <DialogContent initialFocus="input">
        <DialogTitle>
          {replacing === null
            ? 'Add a key'
            : `Replace the ${replacing.title} key`}
        </DialogTitle>
        <DialogDescription>
          {`The key stays on ${computer}. Connect shows only its last 4 characters.`}
        </DialogDescription>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ready) return;
            onSave(chosen, Redacted.make(value.trim()));
            setValue('');
            opened.onOpenChange(false);
          }}
        >
          {replacing === null && (
            <Field invalid={misnamed}>
              <FieldLabel>Name</FieldLabel>
              <Input
                value={name}
                placeholder="openrouter"
                maxLength={32}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                onValueChange={(next: string) => setName(next.toLowerCase())}
              />
              <FieldDescription>
                The name an app asks for, such as openrouter.
              </FieldDescription>
              {misnamed && (
                <FieldError match>
                  Use lowercase letters, digits and _, starting with a letter.
                </FieldError>
              )}
            </Field>
          )}
          <Field>
            <FieldLabel>Key</FieldLabel>
            <Input
              type="password"
              value={value}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              onValueChange={(next: string) => setValue(next)}
            />
          </Field>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={!ready}>
              {replacing === null ? 'Add key' : 'Replace key'}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
