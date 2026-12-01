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
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { VideoScreenShape } from '../logic/shared/index.ts';
import {
  reasonOf,
  titleOf,
  writableOf,
} from '../logic/shared/selectors/index.ts';

export function Delete(self: ViewPropsOf<typeof VideoScreenShape>) {
  const { model, props, send } = self;
  const deleting = model.busy === 'remove';
  const reason = reasonOf(self);
  return (
    <Dialog
      open={model.sheet === 'delete'}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'SheetClosed' });
      }}
    >
      <DialogContent>
        <DialogTitle>
          <span className="[overflow-wrap:anywhere]">
            Delete “{titleOf(self)}”?
          </span>
        </DialogTitle>
        <DialogDescription>
          Its short video, transcripts, summary and clips go from{' '}
          {props.computerName} for good.
        </DialogDescription>
        {reason !== null && (
          <p className="text-caption text-pretty text-muted-foreground">
            {reason}
          </p>
        )}
        {model.problem !== null && (
          <p
            role="alert"
            className="text-caption text-pretty text-failed-foreground"
          >
            {model.problem}
          </p>
        )}
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Keep it
          </DialogClose>
          <Button
            variant="destructive"
            disabled={!writableOf(self) || model.busy !== null}
            focusableWhenDisabled={deleting}
            onClick={() => send({ _tag: 'DeleteConfirmed' })}
          >
            {deleting && <Spinner aria-hidden />}
            Delete video
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
