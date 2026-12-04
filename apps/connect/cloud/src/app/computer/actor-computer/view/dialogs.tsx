import type { ViewPropsOf } from '@kestack/kabuki/react/types';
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
import { usePendingPress } from '../../../view/shared/index.ts';
import { computerOf, type ComputerShape } from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof ComputerShape>;

export function ComputerDialogs(self: Self) {
  const { model, send } = self;
  const press = usePendingPress(model.pending);
  const computer = computerOf(self)!;
  const close = (open: boolean) => {
    if (!open) send({ _tag: 'DialogClosed' });
  };
  const failed = model.failed !== null && (
    <p role="alert" className="text-caption text-failed-foreground">
      Couldn’t reach Connect Cloud. Try again once you’re online.
    </p>
  );
  return (
    <>
      <Dialog open={model.dialog === 'rename'} onOpenChange={close}>
        <DialogContent>
          <DialogTitle>Rename {computer.name}</DialogTitle>
          <DialogDescription>
            The name this account shows it as. Blank shows the name it reports.
          </DialogDescription>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              send({ _tag: 'Renamed' });
            }}
          >
            <Field>
              <FieldLabel>Name</FieldLabel>
              <Input
                value={model.draft}
                maxLength={64}
                onValueChange={(name) => send({ _tag: 'DraftTyped', name })}
              />
            </Field>
          </form>
          {failed}
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button onClick={press(() => send({ _tag: 'Renamed' }))}>
              Rename Computer
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
      <Dialog open={model.dialog === 'remove'} onOpenChange={close}>
        <DialogContent>
          <DialogTitle>Remove {computer.name}?</DialogTitle>
          <DialogDescription>
            It leaves your Computers for good, and its ke-connect can’t report
            to this account again. Its Instances and their data stay on it.
          </DialogDescription>
          {failed}
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Keep it
            </DialogClose>
            <Button
              variant="destructive"
              onClick={press(() => send({ _tag: 'Removed' }))}
            >
              Remove Computer
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
