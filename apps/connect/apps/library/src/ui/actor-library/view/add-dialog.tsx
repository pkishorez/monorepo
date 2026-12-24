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
import { placeForNew, settingsForNew } from '../shared/index.ts';
import type { LibraryShape } from '../shape.ts';
import { SettingsFields } from './shared/index.ts';

export function AddDialog(self: ViewPropsOf<typeof LibraryShape>) {
  const { state, send } = self;
  const adding = state._tag === 'Adding' ? state : null;
  const open = reachableComputers(self.data.computers.value);
  const place = placeForNew(self);
  const settings = settingsForNew(self);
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
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (place !== null)
              send({ _tag: 'AddConfirmed', computerId: place, settings });
          }}
        >
          <DialogBar>
            <DialogTitle>Add a video</DialogTitle>
            <Button type="submit" disabled={place === null}>
              Add video
            </Button>
          </DialogBar>
          <Field invalid={adding !== null && adding.problem !== null}>
            <FieldLabel>YouTube link</FieldLabel>
            <Input
              autoFocus
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              enterKeyHint="done"
              spellCheck={false}
              placeholder="https://youtu.be/…"
              value={adding?.link ?? ''}
              onChange={(event) =>
                send({ _tag: 'LinkChanged', link: event.currentTarget.value })
              }
            />
            {adding !== null && adding.problem !== null && (
              <FieldError match>{adding.problem}</FieldError>
            )}
          </Field>
          <SettingsFields
            settings={settings}
            onPick={(next) => send({ _tag: 'SettingsPicked', settings: next })}
          />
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
