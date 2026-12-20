import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';

export function RemoveDialog({
  app,
  tabs,
  onConfirm,
  onCancel,
}: {
  readonly app: { readonly name: string } | null;
  readonly tabs: string | null;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  return (
    <Dialog
      open={app !== null}
      onOpenChange={(next: boolean) => {
        if (!next) onCancel();
      }}
    >
      <DialogContent>
        <DialogTitle>Remove {app?.name}?</DialogTitle>
        <DialogDescription>
          It has {tabs ?? 'a tab open'}. Removing it deletes its build, and
          those tabs stop working.
        </DialogDescription>
        <DialogActions>
          <Button variant="secondary" onClick={onCancel}>
            Keep it
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            Remove
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
