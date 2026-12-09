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
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import type { Runner } from '../../logic/shared/index.ts';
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
      description={`Only the Hub shows the new name. Leave it empty to use ${reported}, the name the Computer gives itself.`}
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
      description="Cloud forgets this Computer and the Plugins it runs. Run the connect command on it again to bring it back."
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
  onDelete,
}: {
  readonly opened: Opened;
  readonly title: string;
  readonly onDelete: () => void;
}) {
  return (
    <Sheet
      opened={opened}
      title={`Delete ${title}?`}
      description="Cloud forgets it and it stops on every Computer. Its data stays on each Computer, so uploading it again picks up where it left off."
    >
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <DialogClose
          render={<Button variant="destructive" />}
          onClick={onDelete}
        >
          Delete
        </DialogClose>
      </DialogActions>
    </Sheet>
  );
}

export function TurnOffDialog({
  opened,
  title,
  computer,
  onTurnOff,
}: {
  readonly opened: Opened;
  readonly title: string;
  readonly computer: string;
  readonly onTurnOff: () => void;
}) {
  return (
    <Sheet
      opened={opened}
      title={`Turn off ${title}?`}
      description={`This stops ${title} on ${computer}. What it keeps there stays, for when you turn it on again.`}
    >
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <DialogClose
          render={<Button variant="destructive" />}
          onClick={onTurnOff}
        >
          Turn off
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

export function RunnerDialog({
  opened,
  title,
  runner: current,
  onChoose,
}: {
  readonly opened: Opened;
  readonly title: string;
  readonly runner: Runner;
  readonly onChoose: (runner: Runner) => void;
}) {
  const [runner, setRunner] = useState<Runner>(current);
  return (
    <Sheet
      opened={opened}
      title={`Run ${title} as`}
      description="It restarts on the Runner you choose, with the same data."
    >
      <form
        className="flex flex-col gap-6"
        onSubmit={submitted(() => {
          onChoose(runner);
          opened.onOpenChange(false);
        })}
      >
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
          <Button type="submit" disabled={runner === current}>
            Change
          </Button>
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
