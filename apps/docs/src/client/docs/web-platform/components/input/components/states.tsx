import { SearchIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Field,
  FieldError,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import {
  Input,
  InputClear,
  InputGroup,
  Textarea,
} from '@kestack/web-platform/ui/components/input';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * What UI SDK gives every Input, drawn: on its own, with an icon and a
 * clear button, with text around it, invalid, disabled, and the
 * textarea in the same box.
 */

const STATES: ReadonlyArray<{
  readonly title: string;
  readonly about: string;
  readonly field: ReactNode;
}> = [
  {
    title: 'On its own',
    about: 'A line of text, named by the field’s label.',
    field: (
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input placeholder="Ada Lovelace" autoComplete="name" />
      </Field>
    ),
  },
  {
    title: 'With an icon and a clear button',
    about: 'Type, then press ✕: the text clears and focus stays.',
    field: (
      <Field>
        <FieldLabel>Search</FieldLabel>
        <InputGroup>
          <SearchIcon aria-hidden="true" />
          <Input type="search" placeholder="Search people" />
          <InputClear aria-label="Clear search" />
        </InputGroup>
      </Field>
    ),
  },
  {
    title: 'With text around it',
    about: 'Shown, not sent: only what is typed is the value.',
    field: (
      <Field>
        <FieldLabel>Website</FieldLabel>
        <InputGroup>
          <span>https://</span>
          <Input placeholder="example.com" />
        </InputGroup>
      </Field>
    ),
  },
  {
    title: 'Invalid',
    about: 'A red border, and the error under it.',
    field: (
      <Field invalid>
        <FieldLabel>Email</FieldLabel>
        <Input type="email" defaultValue="ada@" />
        <FieldError>Enter an email address like ada@example.com.</FieldError>
      </Field>
    ),
  },
  {
    title: 'Disabled',
    about: 'Faded, out of the tab order, and not sent with the form.',
    field: (
      <Field disabled>
        <FieldLabel>Email</FieldLabel>
        <Input defaultValue="ada@example.com" />
      </Field>
    ),
  },
  {
    title: 'Textarea',
    about: 'The same box for lines of text, growing as you type.',
    field: (
      <Field>
        <FieldLabel>Message</FieldLabel>
        <Textarea
          autoResize
          placeholder="Write a reply…"
          className="max-h-40"
        />
      </Field>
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
