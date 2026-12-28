import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Field,
  FieldError,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { isBlank } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';

export function AddDialog({
  state,
  send,
}: Pick<ViewPropsOf<typeof TodosShape>, 'state' | 'send'>) {
  const isSaving = state._tag === 'Saving';
  const title = isSaving || state._tag === 'Adding' ? state.title : '';
  const problem = state._tag === 'Adding' ? state.problem : null;
  return (
    <Dialog
      phone="top"
      open={isSaving || state._tag === 'Adding'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'Closed' });
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            send({ _tag: 'AddConfirmed' });
          }}
        >
          <DialogTitle>Add a todo</DialogTitle>
          <Field invalid={problem !== null}>
            <FieldLabel>What to do</FieldLabel>
            <Input
              autoFocus
              readOnly={isSaving}
              value={title}
              onChange={(event) =>
                send({ _tag: 'TitleChanged', title: event.currentTarget.value })
              }
            />
            {problem !== null && (
              <FieldError match>That was not saved: {problem}.</FieldError>
            )}
          </Field>
          <DialogActions>
            <DialogClose render={<Button variant="secondary">Cancel</Button>} />
            <Button type="submit" disabled={isSaving || isBlank(title)}>
              {isSaving ? 'Saving…' : 'Save'}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
