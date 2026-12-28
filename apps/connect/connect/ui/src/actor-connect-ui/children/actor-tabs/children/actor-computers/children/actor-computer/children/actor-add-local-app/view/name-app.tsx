import { List } from '@kestack/web-platform/ui/blocks/list';
import { TitleDrawerFact } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogActions,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import type { AppFound } from '../shape.ts';

const LONGEST_NAME = 40;

export function NameApp({
  computer,
  found: { folder, buildsWith, output },
  name,
  onName,
  onBack,
  onAdd,
}: {
  readonly computer: string;
  readonly found: typeof AppFound.Type;
  readonly name: string;
  readonly onName: (name: string) => void;
  readonly onBack: () => void;
  readonly onAdd: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd();
      }}
    >
      <div>
        <DialogTitle>Add a Local App</DialogTitle>
        <DialogDescription>
          It runs on {computer} only, with its own data.
        </DialogDescription>
      </div>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          value={name}
          maxLength={LONGEST_NAME}
          autoComplete="off"
          onChange={(event) => onName(event.currentTarget.value)}
        />
      </Field>
      <div>
        <List aria-label="How it builds">
          <TitleDrawerFact name="Folder">
            <span className="wrap-anywhere">{folder}</span>
          </TitleDrawerFact>
          <TitleDrawerFact name="Builds with">{buildsWith}</TitleDrawerFact>
          <TitleDrawerFact name="Files from">{output}</TitleDrawerFact>
        </List>
        <p className="pt-2 text-caption text-pretty text-muted-foreground">
          To change how it builds, set “local” in the “connect” part of its
          package.json.
        </p>
      </div>
      <DialogActions>
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
        <Button type="submit">Add and build</Button>
      </DialogActions>
    </form>
  );
}
