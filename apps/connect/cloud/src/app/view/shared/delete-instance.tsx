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

export function DeleteInstance({
  label,
  computer,
  disabled,
  onDelete,
}: {
  readonly label: string;
  readonly computer: string;
  readonly disabled: boolean;
  readonly onDelete: () => void;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="ghost" className="text-destructive" />}
        disabled={disabled}
      >
        Delete
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Delete {label}?</DialogTitle>
        <DialogDescription>
          It stops on {computer}. Its data stays on {computer}, so adding an
          Instance of the same name again finds it as it was.
        </DialogDescription>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Keep it
          </DialogClose>
          <DialogClose
            render={<Button variant="destructive" />}
            onClick={onDelete}
          >
            Delete
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
