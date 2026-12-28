import { Button, FormDialog, NoteField, noteIn } from '../shared/ui/index.ts';

export function NoteLine({
  note,
  about,
  disabled,
  onAsk,
}: {
  note: string | null;
  about: string;
  disabled: boolean;
  onAsk: () => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <p className="min-w-0 flex-1 break-words">
        {note ?? <span className="text-muted-fg">No note</span>}
      </p>
      <Button
        tone="ghost"
        size="sm"
        className="-mr-3"
        disabled={disabled}
        aria-label={`${note ? 'Edit' : 'Add'} the note for ${about}`}
        onClick={onAsk}
      >
        {note ? 'Edit note' : 'Add a note'}
      </Button>
    </div>
  );
}

export function NoteDialog({
  open,
  about,
  note,
  saving,
  onClose,
  onSave,
}: {
  open: boolean;
  about: string;
  note: string | null;
  saving: boolean;
  onClose: () => void;
  onSave: (note: string) => void;
}) {
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Note for ${about}`}
      onSubmit={(form) => onSave(noteIn(form))}
      actions={
        <>
          <Button tone="ghost" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" tone="primary" busy={saving && 'Saving…'}>
            Save note
          </Button>
        </>
      }
    >
      <NoteField
        written={note ?? ''}
        disabled={saving}
        hint="Helps you tell it apart later. Only you see it."
      />
    </FormDialog>
  );
}
