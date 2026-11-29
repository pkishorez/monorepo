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
import type { DialogProps } from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The same dialog twice: once a box in the middle of every screen, and
 * once a drawer on a phone.
 */

function EditProfile({
  phone,
  label,
}: Pick<DialogProps, 'phone'> & { readonly label: string }) {
  return (
    <Dialog {...(phone ? { phone } : {})}>
      <DialogTrigger render={<Button variant="secondary" />}>
        {label}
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

const EXAMPLES = [
  {
    title: 'A dialog everywhere',
    about: 'A box in the middle of the screen, on a phone too.',
    dialog: <EditProfile label="Edit profile" />,
  },
  {
    title: 'A drawer on a phone',
    about:
      'On a phone it rises from the bottom, and a swipe down closes it. Elsewhere it is the same box.',
    dialog: <EditProfile phone="drawer" label="Edit profile" />,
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
