import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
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
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { nameProblemOf, type Runner } from '../../logic/shared/index.ts';
import { ConnectCommand } from '../shared/index.ts';

export interface Opened {
  readonly open: boolean;
  readonly round: number;
  readonly onOpenChange: (open: boolean) => void;
}

export function useOpened(): Opened {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  return {
    open,
    round,
    onOpenChange: (next) => {
      setOpen(next);
      if (next) setRound((count) => count + 1);
    },
  };
}

const submitted = (then: () => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  then();
};

function Sheet({
  opened,
  title,
  description,
  children,
}: {
  readonly opened: Opened;
  readonly title: ReactNode;
  readonly description: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Dialog
      phone="drawer"
      open={opened.open}
      onOpenChange={(open: boolean) => opened.onOpenChange(open)}
    >
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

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
    <Sheet
      opened={opened}
      title="Rename this Computer"
      description={`Only this App shows the new name. Leave it empty to use ${reported}, the name the Computer gives itself.`}
    >
      <form
        className="flex flex-col gap-6"
        onSubmit={submitted(() => {
          onRename(chosen === '' || chosen === reported ? null : chosen);
          opened.onOpenChange(false);
        })}
      >
        <Field>
          <FieldLabel>Name</FieldLabel>
          <Input
            value={draft}
            placeholder={reported}
            maxLength={64}
            autoComplete="off"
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
    </Sheet>
  );
}

export function RemoveDialog({
  opened,
  name,
  onRemove,
}: {
  readonly opened: Opened;
  readonly name: string;
  readonly onRemove: () => void;
}) {
  return (
    <Sheet
      opened={opened}
      title={`Remove ${name}?`}
      description="Connect forgets this Computer and the Instances it runs. Run the connect command on it again to bring it back."
    >
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <DialogClose
          render={<Button variant="destructive" />}
          onClick={onRemove}
        >
          Remove
        </DialogClose>
      </DialogActions>
    </Sheet>
  );
}

export function DeleteDialog({
  opened,
  title,
  name,
  computer,
  onDelete,
}: {
  readonly opened: Opened;
  readonly title: string;
  readonly name: string;
  readonly computer: string;
  readonly onDelete: () => void;
}) {
  return (
    <Sheet
      opened={opened}
      title={name === 'default' ? `Turn off ${title}?` : `Delete ${name}?`}
      description={`This stops ${name === 'default' ? title : `the ${title} instance ${name}`} on ${computer} and deletes it, with what it keeps there.`}
    >
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <DialogClose
          render={<Button variant="destructive" />}
          onClick={onDelete}
        >
          {name === 'default' ? 'Turn off' : 'Delete'}
        </DialogClose>
      </DialogActions>
    </Sheet>
  );
}

const RUNNERS = [
  {
    value: 'process',
    label: 'Process',
    about: 'Runs straight on the Computer.',
  },
  {
    value: 'docker',
    label: 'Docker',
    about: 'Runs in a container, kept apart.',
  },
] as const satisfies ReadonlyArray<{
  readonly value: Runner;
  readonly label: string;
  readonly about: string;
}>;

export function AddInstanceDialog({
  opened,
  title,
  taken,
  onAdd,
}: {
  readonly opened: Opened;
  readonly title: string;
  readonly taken: ReadonlyArray<string>;
  readonly onAdd: (name: string, runner: Runner) => void;
}) {
  const [name, setName] = useState('');
  const [runner, setRunner] = useState<Runner>('process');
  const [tried, setTried] = useState(false);
  const problem = nameProblemOf(name.trim(), taken);
  return (
    <Sheet
      opened={opened}
      title={`Add an instance of ${title}`}
      description="Each instance runs on its own, with its own data and its own page."
    >
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={submitted(() => {
          setTried(true);
          if (problem !== null) return;
          onAdd(name.trim(), runner);
          opened.onOpenChange(false);
        })}
      >
        <Field invalid={tried && problem !== null}>
          <FieldLabel>Name</FieldLabel>
          <Input
            value={name}
            placeholder="work"
            maxLength={32}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            onValueChange={(value: string) => setName(value)}
          />
          {tried && problem !== null ? (
            <FieldError match>{problem}</FieldError>
          ) : (
            <FieldDescription>
              Lowercase letters, digits and dashes.
            </FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel>Runs as</FieldLabel>
          <RadioGroup<Runner>
            value={runner}
            onValueChange={(value: Runner | null) =>
              setRunner(value ?? 'process')
            }
            className="gap-1"
          >
            {RUNNERS.map((each) => (
              <label
                key={each.value}
                className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5"
              >
                <Radio value={each.value} className="mt-0.5" />
                <span className="flex flex-col">
                  <span className="text-body">{each.label}</span>
                  <span className="text-caption text-muted-foreground">
                    {each.about}
                  </span>
                </span>
              </label>
            ))}
          </RadioGroup>
        </Field>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Cancel
          </DialogClose>
          <Button type="submit">Add instance</Button>
        </DialogActions>
      </form>
    </Sheet>
  );
}

export function ConnectDialog({ opened }: { readonly opened: Opened }) {
  return (
    <Sheet
      opened={opened}
      title="Connect another Computer"
      description="Run this in a terminal on it, and sign in with this Account when it asks. It shows up here on its own."
    >
      <ConnectCommand />
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>Done</DialogClose>
      </DialogActions>
    </Sheet>
  );
}
