import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A small form: a field set of two fields, checked by the browser's own
 * rules when it is sent. Errors show only after a try, and update as
 * the value is fixed.
 */

export function Form() {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <Panel>
      <form
        className="flex max-w-md flex-col gap-6 p-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSent(String(new FormData(event.currentTarget).get('email')));
        }}
        onReset={() => setSent(null)}
      >
        <FieldSet>
          <FieldLegend>Invite someone</FieldLegend>
          <FieldDescription>
            They get an email with a link to join.
          </FieldDescription>
          <FieldGroup>
            <Field name="name">
              <FieldLabel>Name</FieldLabel>
              <Input autoComplete="off" required />
              <FieldError match="valueMissing">Enter their name.</FieldError>
            </Field>
            <Field name="email">
              <FieldLabel>Email</FieldLabel>
              <Input type="email" autoComplete="off" required />
              <FieldDescription>Their work email.</FieldDescription>
              <FieldError match="valueMissing">
                Enter their email address.
              </FieldError>
              <FieldError match="typeMismatch">
                Enter an email address like ada@example.com.
              </FieldError>
            </Field>
          </FieldGroup>
        </FieldSet>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <p
            role="status"
            className="text-caption text-muted-foreground sm:me-auto"
          >
            {sent ? `Invited ${sent}.` : null}
          </p>
          <Button variant="secondary" type="reset">
            Clear
          </Button>
          <Button type="submit">Send invite</Button>
        </div>
      </form>
    </Panel>
  );
}
