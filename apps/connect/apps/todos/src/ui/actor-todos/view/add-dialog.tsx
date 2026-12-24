import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { reachableComputers } from '@kestack/connect-sdk/ui';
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
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { isBlank, placeForNew } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';

export function AddDialog(self: ViewPropsOf<typeof TodosShape>) {
  const { state, send } = self;
  const adding = state._tag === 'Adding' ? state : null;
  const title = adding?.title ?? '';
  const problem = adding?.problem ?? null;
  const open = reachableComputers(self.data.computers.value);
  const place = placeForNew(self);
  return (
    <Dialog
      phone="top"
      open={adding !== null}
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
          <Field invalid={problem !== null}>
            <FieldLabel>What to do</FieldLabel>
            <Input
              autoFocus
              value={title}
              onChange={(event) =>
                send({ _tag: 'TitleChanged', title: event.currentTarget.value })
              }
            />
            {problem !== null && (
              <FieldError match>That was not saved: {problem}.</FieldError>
            )}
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
