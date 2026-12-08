import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Field,
  FieldGroup,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input, Textarea } from '@kestack/web-platform/ui/components/input';

export function Editor({
  isNew,
  to,
  body,
  problem,
  onTo,
  onBody,
  onKeep,
  onDiscard,
  onRemove,
}: {
  readonly isNew: boolean;
  readonly to: string;
  readonly body: string;
  readonly problem: string | null;
  readonly onTo: (to: string) => void;
  readonly onBody: (body: string) => void;
  readonly onKeep: () => void;
  readonly onDiscard: () => void;
  readonly onRemove: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onKeep();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          onKeep();
        }
      }}
    >
      <h2 className="font-letter text-title">
        {isNew ? 'A new letter' : `Your letter to ${to}`}
      </h2>
      <FieldGroup>
        <Field>
          <FieldLabel>To</FieldLabel>
          <Input
            value={to}
            autoComplete="off"
            placeholder="Mom, Sam, my dear Ana"
            autoFocus={isNew}
            onChange={(event) => onTo(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel>Letter</FieldLabel>
          <Textarea
            autoResize
            value={body}
            className="min-h-48 font-letter"
            placeholder="What would you want them to know?"
            onChange={(event) => onBody(event.target.value)}
          />
        </Field>
      </FieldGroup>
      {problem !== null && (
        <p role="alert" className="text-caption text-destructive">
          {problem}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:flex">
        <Button type="submit">Keep this letter</Button>
        <Button type="button" variant="secondary" onClick={onDiscard}>
          {isNew ? 'Discard' : 'Cancel'}
        </Button>
      </div>
      {!isNew && (
        <div className="flex flex-col items-start gap-3 border-t border-border pt-6">
          <p className="text-caption text-muted-foreground">
            Removing it turns off its link too.
          </p>
          <Button type="button" variant="destructive" onClick={onRemove}>
            Remove letter
          </Button>
        </div>
      )}
    </form>
  );
}
