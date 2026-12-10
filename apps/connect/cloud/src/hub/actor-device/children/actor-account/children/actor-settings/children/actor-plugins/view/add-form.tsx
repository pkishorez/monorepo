import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  canAddOf,
  type PluginsShape,
  shownProblemOf,
} from '../logic/shared/index.ts';

export function AddForm({
  self,
}: {
  readonly self: ViewPropsOf<typeof PluginsShape>;
}) {
  const problem = shownProblemOf(self);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        self.send({ _tag: 'AddChosen' });
      }}
    >
      <Field invalid={problem !== null}>
        <FieldLabel>GitHub address</FieldLabel>
        <Input
          value={self.model.draft}
          placeholder="github.com/owner/repo#app"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          disabled={self.model.adding}
          onValueChange={(text: string) =>
            self.send({ _tag: 'DraftChanged', text })
          }
        />
        {problem === null ? (
          <FieldDescription>
            Every Computer of yours runs its newest Release.
          </FieldDescription>
        ) : (
          <p role="alert" className="text-caption text-failed-foreground">
            {problem}
          </p>
        )}
      </Field>
      <Button
        type="submit"
        className="self-start"
        disabled={!canAddOf(self) || problem !== null}
      >
        {self.model.adding ? 'Adding…' : 'Add'}
      </Button>
    </form>
  );
}
