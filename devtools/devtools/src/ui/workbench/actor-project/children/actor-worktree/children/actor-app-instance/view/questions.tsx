import { Redacted } from 'effect';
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
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { holderOfAddress, missingSecrets } from '../shared/index.js';
import type { AppInstanceShape } from '../shape.js';

type Self = ViewPropsOf<typeof AppInstanceShape>;

export function SecretsDialog(self: Self) {
  const { state, props, send } = self;
  const names =
    state._tag === 'AskingSecrets' ? missingSecrets(self, state.way) : [];
  return (
    <Dialog
      phone="top"
      open={state._tag === 'AskingSecrets'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            const given = new FormData(event.currentTarget);
            send({
              _tag: 'SecretsEntered',
              values: Object.fromEntries(
                names.map((name) => [
                  name,
                  Redacted.make(String(given.get(name) ?? '').trim()),
                ]),
              ),
            });
          }}
        >
          <DialogTitle>
            {state._tag === 'AskingSecrets'
              ? `${state.way} needs its secrets`
              : 'Secrets'}
          </DialogTitle>
          <DialogDescription>
            Asked once for {props.project}, and kept on this computer. Agents
            never see them.
          </DialogDescription>
          {names.map((name, at) => (
            <Field key={name}>
              <FieldLabel>{name}</FieldLabel>
              <Input
                name={name}
                type="password"
                required
                autoComplete="off"
                autoFocus={at === 0}
              />
            </Field>
          ))}
          <DialogActions>
            <DialogClose render={<Button variant="secondary">Cancel</Button>} />
            <Button type="submit">Save and start</Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TakeOverDrawer(self: Self) {
  const { state, send } = self;
  const holder =
    state._tag === 'AskingTakeOver' ? holderOfAddress(self, state.way) : null;
  return (
    <Drawer
      open={state._tag === 'AskingTakeOver'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Already running in another worktree</DrawerTitle>
        <DrawerDescription>
          {holder === null
            ? 'It has stopped there since, so it can start here.'
            : `${holder.worktree} runs it at ${holder.address}, and only one can at a time. Its data there stays.`}
        </DrawerDescription>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button onClick={() => send({ _tag: 'TakeOverConfirmed' })}>
            Stop it there, start it here
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
