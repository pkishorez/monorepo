import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { isBlank, placeForNew, places } from '../shared/index.ts';
import type { AppShape } from '../shape.ts';

export function AddDialog(self: ViewPropsOf<typeof AppShape>) {
  const { state, send } = self;
  const title = state._tag === 'Adding' ? state.title : '';
  const open = places(self);
  const place = placeForNew(self);
  return (
    <Dialog
      phone="top"
      open={state._tag === 'Adding'}
      onOpenChange={(next: boolean) => {
        if (!next) send({ _tag: 'AddClosed' });
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (place !== null)
              send({ _tag: 'AddConfirmed', computerId: place });
          }}
        >
          <DialogTitle>Add a todo</DialogTitle>
          <Field>
            <FieldLabel>What to do</FieldLabel>
            <Input
              autoFocus
              value={title}
              onChange={(event) =>
                send({ _tag: 'TitleChanged', title: event.currentTarget.value })
              }
            />
          </Field>
          {open.length === 0 && (
            <p role="alert" className="text-caption text-muted-foreground">
              No Computer can be reached to keep it.
            </p>
          )}
          {open.length > 1 && (
            <RadioGroup
              aria-label="Computer"
              value={place ?? ''}
              onValueChange={(computerId) => {
                if (computerId !== null)
                  send({ _tag: 'PlacePicked', computerId });
              }}
            >
              {open.map(({ computerId, name }) => (
                <label
                  key={computerId}
                  className="flex min-h-11 items-center gap-3 text-control"
                >
                  <Radio value={computerId} aria-label={name} />
                  {name}
                </label>
              ))}
            </RadioGroup>
          )}
          <DialogActions>
            <DialogClose render={<Button variant="secondary">Cancel</Button>} />
            <Button type="submit" disabled={isBlank(title) || place === null}>
              Add todo
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
