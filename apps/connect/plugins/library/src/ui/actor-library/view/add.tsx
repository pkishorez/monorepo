import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { LINK_MAX, type Recipe } from '../../../actions.ts';
import type { Kind } from '../../../tables.ts';
import {
  canSaveOf,
  type Draft,
  type Drafted,
  draftedOf,
  targetOf,
  type View,
  whereIs,
} from '../logic/shared/index.ts';
import { FolderChips } from './chips.tsx';
import type { Self } from './props.ts';

type Part = { readonly self: Self; readonly draft: Draft };

const STRENGTHS = {
  light: 'Silences, fillers and ads.',
  normal: 'Also greetings, small talk and repeats.',
  heavy: 'Also side stories and long introductions.',
} as const;

type Strength = keyof typeof STRENGTHS;

const strengthOf = (recipe: Recipe): Strength | null =>
  recipe === 'light' || recipe === 'normal' || recipe === 'heavy'
    ? recipe
    : null;

function Strengths({ self, draft }: Part) {
  const strength = strengthOf(draft.recipe) ?? 'normal';
  return (
    <div className="flex flex-col gap-1.5 bg-foreground/[0.03] pr-3.5 pb-3 pl-11.5">
      <SegmentedControl<Strength>
        size="sm"
        aria-label="How much to cut"
        value={strength}
        onValueChange={(recipe) => {
          if (recipe !== null) self.send({ _tag: 'Drafted', recipe });
        }}
        className="w-full"
      >
        <SegmentedControlItem value="light">Light</SegmentedControlItem>
        <SegmentedControlItem value="normal">Normal</SegmentedControlItem>
        <SegmentedControlItem value="heavy">Heavy</SegmentedControlItem>
      </SegmentedControl>
      <p className="text-caption text-muted-foreground">
        {STRENGTHS[strength]}
      </p>
    </div>
  );
}

const RECIPES = [
  {
    value: 'short',
    title: 'Short version and summary',
    text: 'Cuts silences, fillers and ads, and writes a summary and transcript. Keeps the original too.',
  },
  { value: 'none', title: 'Just download', text: 'Nothing else.' },
] as const;

function Recipes({ self, draft }: Part) {
  const value = draft.recipe === 'none' ? 'none' : 'short';
  return (
    <div className="flex flex-col gap-2">
      <p id="recipe" className="text-label">
        What to do with it
      </p>
      <div className="overflow-hidden rounded-xl border border-border">
        <RadioGroup<'short' | 'none'>
          aria-labelledby="recipe"
          value={value}
          onValueChange={(next) => {
            if (next !== null && next !== value)
              self.send({
                _tag: 'Drafted',
                recipe: next === 'none' ? 'none' : 'normal',
              });
          }}
          className="gap-0 pointer-fine:gap-0"
        >
          {RECIPES.map((recipe) => (
            <div
              key={recipe.value}
              className="border-b border-border last:border-transparent"
            >
              <label className="flex cursor-pointer items-start gap-3 px-3.5 py-3 has-data-checked:bg-foreground/[0.03]">
                <Radio value={recipe.value} className="mt-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block text-label">{recipe.title}</span>
                  <span className="block text-caption text-pretty text-muted-foreground">
                    {recipe.text}
                  </span>
                </span>
              </label>
              {recipe.value === 'short' && value === 'short' && (
                <Strengths self={self} draft={draft} />
              )}
            </div>
          ))}
        </RadioGroup>
      </div>
    </div>
  );
}

function KindField({
  self,
  drafted,
}: {
  readonly self: Self;
  readonly drafted: Drafted;
}) {
  const { kind, guessed } = drafted;
  return (
    <Field>
      <FieldLabel>Save as</FieldLabel>
      <SegmentedControl<Kind>
        aria-label="Save as"
        value={kind}
        onValueChange={(next) => {
          if (next !== null) self.send({ _tag: 'Drafted', kind: next });
        }}
        className="w-full"
      >
        <SegmentedControlItem value="video">Video</SegmentedControlItem>
        <SegmentedControlItem value="bookmark">Bookmark</SegmentedControlItem>
      </SegmentedControl>
      <FieldDescription>
        {kind === guessed
          ? `It looks like a ${guessed === 'video' ? 'video' : 'web page'}.`
          : kind === 'bookmark'
            ? 'Only the link is saved, with a summary of its page.'
            : 'It will try to download a video from this page.'}
      </FieldDescription>
    </Field>
  );
}

function ComputerField({ self }: { readonly self: Self }) {
  const { computers } = self.props;
  const target = targetOf(self);
  return (
    <Select
      items={computers.map(({ id, name }) => ({ value: id, label: name }))}
      value={target?.id ?? null}
      onValueChange={(computer) => {
        if (computer !== null) self.send({ _tag: 'Drafted', computer });
      }}
    >
      <Field>
        <FieldLabel>Computer</FieldLabel>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
      </Field>
      <SelectContent>
        {computers.map(({ id, name, reachable }) => (
          <SelectItem key={id} value={id} disabled={!reachable}>
            {reachable ? name : `${name}, away`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Options({
  self,
  draft,
  drafted,
}: Part & { readonly drafted: Drafted }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-mx-2 flex min-h-11 touch-manipulation items-center gap-2 rounded-lg px-2 text-left text-caption text-muted-foreground outline-none transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5"
      >
        <span className="min-w-0 flex-1 truncate">
          {[
            drafted.kind === 'bookmark'
              ? 'Link and summary'
              : draft.recipe === 'none'
                ? 'Just download'
                : 'Short version and summary',
            targetOf(self)?.name ?? 'No Computer is on',
          ].join(' · ')}
        </span>
        <span className="text-label text-foreground">Change</span>
      </button>
    );
  return (
    <>
      <KindField self={self} drafted={drafted} />
      {drafted.kind === 'video' && <Recipes self={self} draft={draft} />}
      <ComputerField self={self} />
    </>
  );
}

function Already({
  self,
  item,
}: {
  readonly self: Self;
  readonly item: NonNullable<Drafted['already']>;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-muted py-2.5 pr-2.5 pl-4">
      <p className="min-w-0 text-caption text-pretty">
        You saved this already. It’s in {whereIs(item)}.
      </p>
      <Button
        variant="surface"
        size="sm"
        onClick={() =>
          self.send({
            _tag: 'ItemOpened',
            computer: item.computer,
            id: item.id,
          })
        }
      >
        Show it
      </Button>
    </div>
  );
}

function Places({ self, draft }: Part) {
  return (
    <>
      <SegmentedControl<View>
        aria-label="Put it in"
        value={draft.next ? 'next' : 'vault'}
        onValueChange={(view) => {
          if (view !== null)
            self.send({ _tag: 'Drafted', next: view === 'next' });
        }}
        className="w-full"
      >
        <SegmentedControlItem value="next">Up next</SegmentedControlItem>
        <SegmentedControlItem value="vault">Vault</SegmentedControlItem>
      </SegmentedControl>
      {!draft.next && (
        <FolderChips
          drafting
          self={self}
          value={draft.folder}
          onPick={(folder) => self.send({ _tag: 'Drafted', folder })}
        />
      )}
    </>
  );
}

function Form({ self, draft }: Part) {
  const [tried, setTried] = useState(false);
  const drafted = draftedOf(self);
  const wrong = tried && draft.url.trim() !== '' && drafted === null;
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        self.send({ _tag: 'SaveAsked' });
      }}
    >
      <div className="sticky -top-6 z-sticky -mx-6 -mt-6 flex items-center justify-between gap-3 bg-popover px-6 pt-6 pb-1">
        <DialogTitle>Add to Library</DialogTitle>
        <Button type="submit" disabled={!canSaveOf(self)}>
          Save
        </Button>
      </div>
      <Field>
        <FieldLabel>Link</FieldLabel>
        <Input
          type="url"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="Paste a link"
          maxLength={LINK_MAX}
          aria-invalid={wrong || undefined}
          value={draft.url}
          onBlur={() => setTried(true)}
          onChange={(event) =>
            self.send({ _tag: 'Drafted', url: event.currentTarget.value })
          }
        />
        {wrong && (
          <p role="alert" className="text-caption text-destructive">
            That isn’t a link. Paste one like https://example.com/page.
          </p>
        )}
      </Field>
      {drafted !== null &&
        (drafted.already === null ? (
          <>
            <p className="-mt-2 truncate text-caption text-muted-foreground">
              {drafted.kind === 'video' ? 'Video' : 'Bookmark'} · {drafted.site}
            </p>
            <Places self={self} draft={draft} />
            <Options self={self} draft={draft} drafted={drafted} />
          </>
        ) : (
          <Already self={self} item={drafted.already} />
        ))}
    </form>
  );
}

export function Add({ self }: { readonly self: Self }) {
  const { draft } = self.model;
  const [kept, setKept] = useState(draft);
  if (draft !== null && draft !== kept) setKept(draft);
  return (
    <Dialog
      phone="top"
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) self.send({ _tag: 'AddClosed' });
      }}
    >
      <DialogContent initialFocus="input">
        {kept !== null && <Form self={self} draft={kept} />}
      </DialogContent>
    </Dialog>
  );
}
