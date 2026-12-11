import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * One dialog for each shape a phone has: with a field, at the top; with
 * none, a drawer.
 */

function EditProfile() {
  return (
    <Dialog phone="top">
      <DialogTrigger render={<Button variant="secondary" />}>
        Edit profile
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Edit profile</DialogTitle>
        <DialogDescription>
          Your name is shown to the people you share with.
        </DialogDescription>
        <Field>
          <FieldLabel>Name</FieldLabel>
          <Input defaultValue="Ada Lovelace" />
        </Field>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Cancel
          </DialogClose>
          <DialogClose render={<Button />}>Save changes</DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function SignOut() {
  return (
    <Dialog phone="drawer">
      <DialogTrigger render={<Button variant="secondary" />}>
        Sign out
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Sign out?</DialogTitle>
        <DialogDescription>
          What you saved stays on this device.
        </DialogDescription>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Cancel
          </DialogClose>
          <DialogClose render={<Button />}>Sign out</DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

const EXAMPLES = [
  {
    title: 'With a field',
    about:
      'On a phone it sits at the top, and the keyboard comes and goes below it.',
    dialog: <EditProfile />,
  },
  {
    title: 'With nothing to type',
    about:
      'On a phone it rises from the bottom, and a swipe down closes it. Elsewhere it is the same box.',
    dialog: <SignOut />,
  },
];

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {EXAMPLES.map((example) => (
          <article
            key={example.title}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-lg bg-muted/50">
              {example.dialog}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">{example.title}</h4>
              <p className="text-caption text-muted-foreground">
                {example.about}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
