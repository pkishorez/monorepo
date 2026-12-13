import { useState } from 'react';
import { Redacted } from 'effect';
import { PageShell } from '@kestack/connect-plugin/ui';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogClose,
  DialogContent,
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
import { setupOf } from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { Row } from './row.tsx';

const keyLines = {
  saved: 'Saved on this Computer',
  environment: 'From this Computer’s environment',
  missing: 'Not set. Kokoro needs no key.',
  invalid: 'OpenRouter refused this key. Enter another.',
  unavailable: 'Couldn’t check the key. Try again when online.',
};

const toolTitles = {
  checking: 'Preparing',
  ready: 'Ready',
  failed: 'Needs attention',
};

function KeyDialog({
  self,
  open,
  onOpenChange,
}: {
  readonly self: Self;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { model, props, send } = self;
  const disabled = model.checking || !props.computer.reachable;
  return (
    <Dialog phone="top" open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus="input">
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const key = String(new FormData(form).get('key') ?? '').trim();
            if (!key || disabled) return;
            form.reset();
            send({ _tag: 'KeySubmitted', token: Redacted.make(key) });
            onOpenChange(false);
          }}
        >
          <DialogBar>
            <DialogClose
              render={<Button variant="quiet" type="button" flush="start" />}
            >
              Cancel
            </DialogClose>
            <DialogTitle>OpenRouter key</DialogTitle>
            <Button type="submit" disabled={disabled}>
              Save
            </Button>
          </DialogBar>
          <Field>
            <FieldLabel>
              {model.keyState === 'saved' ? 'New API key' : 'API key'}
            </FieldLabel>
            <Input
              name="key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              maxLength={210}
              placeholder="sk-or-…"
              disabled={!props.computer.reachable}
            />
          </Field>
          <p className="text-caption text-muted-foreground">
            Gemini sends narration to OpenRouter and uses your credits. Only{' '}
            {props.computer.name} keeps the key.
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Settings({ self }: { readonly self: Self }) {
  const { model, props, send } = self;
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const setup = setupOf(self);
  const reachable = props.computer.reachable;
  return (
    <PageShell
      inner={{
        title: 'Settings',
        line: props.computer.name,
        back: 'AI Explainer',
        onBack: () => send({ _tag: 'BackPressed' }),
      }}
    >
      <div className="flex flex-col gap-8">
        <ListSection title="Video tools">
          <List aria-label="Video tools">
            <Row
              lead={null}
              title={
                !reachable
                  ? 'Offline'
                  : setup
                    ? toolTitles[setup.phase]
                    : 'Checking'
              }
              caption={
                !reachable
                  ? props.computer.name + ' can’t be reached.'
                  : setup?.phase === 'ready'
                    ? 'Set up on ' + props.computer.name + '.'
                    : (setup?.message ?? 'Asking ' + props.computer.name)
              }
              chevron={false}
              onOpen={null}
            />
          </List>
        </ListSection>
        <ListSection title="Gemini narration">
          <List navigable aria-label="Gemini narration">
            <Row
              lead={null}
              title="OpenRouter key"
              caption={
                model.checking || !model.keyState
                  ? 'Checking…'
                  : keyLines[model.keyState]
              }
              chevron
              onOpen={reachable ? () => setEditing(true) : null}
            />
            {model.keyState === 'saved' && (
              <Row
                lead={null}
                title="Remove key"
                caption="Gemini narration stops until a new key is saved."
                chevron={false}
                onOpen={
                  reachable && !model.checking ? () => setRemoving(true) : null
                }
              />
            )}
          </List>
        </ListSection>
      </div>
      <KeyDialog self={self} open={editing} onOpenChange={setEditing} />
      <Drawer open={removing} onOpenChange={setRemoving}>
        <DrawerContent>
          <DrawerTitle>Remove the OpenRouter key?</DrawerTitle>
          <DrawerDescription>
            {props.computer.name} forgets it. New series can still use Kokoro.
          </DrawerDescription>
          <DrawerActions>
            <DrawerClose render={<Button variant="secondary" />}>
              Cancel
            </DrawerClose>
            <Button
              variant="destructive"
              onClick={() => {
                setRemoving(false);
                send({ _tag: 'KeyRemoved' });
              }}
            >
              Remove key
            </Button>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </PageShell>
  );
}
