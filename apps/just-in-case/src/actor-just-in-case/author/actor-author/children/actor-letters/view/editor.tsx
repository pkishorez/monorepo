import { useEffect, useId, useRef } from 'react';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { MarkdownEditor } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { DateTimePicker } from '@kestack/web-platform/ui/components/date-time-picker';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { ExternalLinkIcon } from 'lucide-react';
import { EmailsField } from '../../../view/shared/index.ts';
import { isLinked, type Openings, type Shown } from '../logic/shared/index.ts';
import { urlOf } from './link.ts';

function OpensOn({
  opensAt,
  open,
  openings,
  onChange,
}: {
  readonly opensAt: number;
  readonly open: boolean;
  readonly openings: Openings;
  readonly onChange: (opensAt: number) => void;
}) {
  return (
    <Field>
      <FieldLabel>Opens on</FieldLabel>
      <DateTimePicker
        value={opensAt}
        min={openings.earliest}
        max={openings.latest}
        presets={openings.presets}
        className="w-full sm:w-auto"
        onChange={onChange}
      />
      <FieldDescription>
        {open
          ? 'Open now, by its link, for the people it’s shared with and on your page. Pick a later day to seal it again.'
          : 'Sealed until then, however you share it.'}
      </FieldDescription>
    </Field>
  );
}

function Public({
  shared,
  onChange,
}: {
  readonly shared: boolean;
  readonly onChange: (shared: boolean) => void;
}) {
  const description = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${description}-switch`}>Public</Label>
        <p id={description} className="text-caption text-muted-foreground">
          Listed on your public page. Its words show there once it opens.
        </p>
      </div>
      <Switch
        id={`${description}-switch`}
        aria-describedby={description}
        checked={shared}
        className="mt-0.5"
        onCheckedChange={onChange}
      />
    </div>
  );
}

function Link({ letter }: { readonly letter: Shown }) {
  const url = urlOf(letter.link);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-label">Their link</h2>
      <div className="flex items-center gap-1 rounded-md bg-muted py-1 pr-1 pl-3">
        <span className="min-w-0 flex-1 truncate text-caption text-muted-foreground">
          {url}
        </span>
        <CopyButton text={url} label={`Copy the link for ${letter.to}`} />
        <Button
          variant="quiet"
          size="icon-sm"
          aria-label={`See what ${letter.to} sees`}
          render={<a href={url} target="_blank" rel="noreferrer" />}
        >
          <ExternalLinkIcon aria-hidden />
        </Button>
      </div>
    </section>
  );
}

export function Editor({
  letter,
  to,
  body,
  opensAt,
  open,
  shared,
  recipients,
  recipient,
  refused,
  openings,
  problem,
  onTo,
  onBody,
  onOpensAt,
  onShared,
  onRecipient,
  onAddRecipient,
  onRemoveRecipient,
  onKeep,
  onDiscard,
  onRemove,
}: {
  readonly letter: Shown | null;
  readonly to: string;
  readonly body: string;
  readonly opensAt: number;
  readonly open: boolean;
  readonly shared: boolean;
  readonly recipients: ReadonlyArray<string>;
  readonly recipient: string;
  readonly refused: string | null;
  readonly openings: Openings;
  readonly problem: string | null;
  readonly onTo: (to: string) => void;
  readonly onBody: (body: string) => void;
  readonly onOpensAt: (opensAt: number) => void;
  readonly onShared: (shared: boolean) => void;
  readonly onRecipient: (recipient: string) => void;
  readonly onAddRecipient: (email: string) => void;
  readonly onRemoveRecipient: (email: string) => void;
  readonly onKeep: () => void;
  readonly onDiscard: () => void;
  readonly onRemove: () => void;
}) {
  const form = useId();
  const field = useRef<HTMLInputElement>(null);
  const isNew = letter === null;
  useEffect(() => {
    if (isNew && matchMedia('(pointer: fine)').matches) field.current?.focus();
  }, [isNew]);
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>
            {letter === null ? 'New letter' : `To ${letter.to}`}
          </HeaderTitle>
          <HeaderActions className="gap-1 pr-1 md:pr-2">
            <Button type="button" variant="ghost" size="sm" onClick={onDiscard}>
              {letter === null ? 'Discard' : 'Cancel'}
            </Button>
            <Button type="submit" form={form} size="sm">
              Keep
            </Button>
          </HeaderActions>
        </Header>
      }
    >
      <form
        id={form}
        className="flex flex-col gap-8 pt-2"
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
        <FieldGroup>
          <Field>
            <FieldLabel>To</FieldLabel>
            <Input
              value={to}
              autoComplete="off"
              placeholder="Mom, Sam, my dear Ana"
              ref={field}
              onChange={(event) => onTo(event.target.value)}
            />
          </Field>
          <MarkdownEditor
            label="Letter"
            value={body}
            className="font-letter text-lede"
            placeholder="What would you want them to know?"
            onChange={onBody}
          />
        </FieldGroup>
        <FieldGroup className="border-t-(length:--hairline) border-border pt-8">
          <OpensOn
            opensAt={opensAt}
            open={open}
            openings={openings}
            onChange={onOpensAt}
          />
          <EmailsField
            label="Share with"
            chips={recipients.map((email) => ({ email }))}
            chipsLabel="Shared with"
            typed={recipient}
            refused={refused}
            about="No email is sent. When they sign in with this address, they’re asked to accept your letters, then find this one under For you."
            onType={onRecipient}
            onAdd={onAddRecipient}
            onRemove={onRemoveRecipient}
          />
          <Public shared={shared} onChange={onShared} />
        </FieldGroup>
        {problem !== null && (
          <p role="alert" className="text-caption text-destructive">
            {problem}
          </p>
        )}
      </form>
      {letter !== null && (
        <div className="flex flex-col gap-8 pt-10">
          {isLinked(letter) && <Link letter={letter} />}
          <section className="flex flex-col items-start gap-2 border-t-(length:--hairline) border-border pt-6">
            <p className="text-caption text-muted-foreground">
              Removing this letter turns off its link too.
            </p>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onRemove}
            >
              Remove letter
            </Button>
          </section>
        </div>
      )}
    </Page>
  );
}
