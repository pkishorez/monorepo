import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { reachableComputers } from '@kestack/connect-sdk/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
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
          <DialogBar>
            <DialogTitle>Add a todo</DialogTitle>
            <Button type="submit" disabled={isBlank(title) || place === null}>
              Add todo
            </Button>
          </DialogBar>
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
            <p
              role="alert"
              className="text-label font-normal text-muted-foreground"
            >
              No Computer can be reached to keep it.
            </p>
          )}
          {open.length > 1 && (
            <Field>
              <FieldLabel>Computer</FieldLabel>
              <Select
                items={open.map(({ computerId, name }) => ({
                  value: computerId,
                  label: name,
                }))}
                value={place}
                onValueChange={(computerId) => {
                  if (computerId !== null)
                    send({ _tag: 'PlacePicked', computerId });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {open.map(({ computerId, name }) => (
                    <SelectItem key={computerId} value={computerId}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
