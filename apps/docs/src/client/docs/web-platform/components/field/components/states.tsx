import type { ReactNode } from 'react';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * What a Field shows around its control: a description, an error,
 * disabled, and a Label naming a control outside any field.
 */

const STATES: ReadonlyArray<{
  readonly title: string;
  readonly about: string;
  readonly field: ReactNode;
}> = [
  {
    title: 'With a description',
    about: 'A caption under the control, read with it by screen readers.',
    field: (
      <Field>
        <FieldLabel>Username</FieldLabel>
        <Input autoComplete="username" placeholder="ada" />
        <FieldDescription>Shown on your public profile.</FieldDescription>
      </Field>
    ),
  },
  {
    title: 'With an error',
    about: 'A red border, and what is wrong under it.',
    field: (
      <Field invalid>
        <FieldLabel>Username</FieldLabel>
        <Input autoComplete="username" defaultValue="ada" />
        <FieldError>That username is taken.</FieldError>
      </Field>
    ),
  },
  {
    title: 'Disabled',
    about: 'Label, control and description fade together.',
    field: (
      <Field disabled>
        <FieldLabel>Username</FieldLabel>
        <Input defaultValue="ada" />
        <FieldDescription>Usernames can’t change.</FieldDescription>
      </Field>
    ),
  },
  {
    title: 'A label outside a field',
    about: 'Label points at a control by its id, and a press focuses it.',
    field: (
      <div className="flex flex-col gap-2">
        <Label htmlFor="field-demo-team">Team</Label>
        <Input id="field-demo-team" placeholder="Design" />
      </div>
    ),
  },
];

export function States() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {STATES.map((state) => (
          <article
            key={state.title}
            className="flex flex-col gap-4 rounded-xl border border-border p-4"
          >
            {state.field}
            <div className="mt-auto space-y-1">
              <h4 className="text-label">{state.title}</h4>
              <p className="text-caption text-muted-foreground">
                {state.about}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
