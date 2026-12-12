import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { FOLDER_MAX, LINK_MAX } from '../../../actions.ts';
import type { Kind, Want } from '../../../tables.ts';
import {
  canSaveOf,
  type Draft,
  type Drafted,
  draftedOf,
  foldersOf,
  targetOf,
  UNSORTED,
  whereIs,
} from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { choicesOf, chosenOf } from './wants.ts';

type Part = { readonly self: Self; readonly draft: Draft };

const NAMES: Readonly<Record<Kind, string>> = {
  video: 'Video',
  bookmark: 'Bookmark',
};

function Wants({ self, draft, kind }: Part & { readonly kind: Kind }) {
  return (
    <RadioGroup<Want>
      aria-label="What to keep"
      value={chosenOf(kind, draft.want)}
      onValueChange={(want) => {
        if (want !== null) self.send({ _tag: 'Drafted', want });
      }}
      className="-mx-3 gap-0 pointer-fine:gap-0"
    >
      {choicesOf(kind).map(({ want, title, text }) => (
        <label
          key={want}
          className="flex cursor-pointer touch-manipulation items-start gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 ease-out select-none has-data-checked:bg-foreground/5"
        >
          <Radio value={want} className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="block text-label">{title}</span>
            <span className="block text-caption text-pretty text-muted-foreground">
              {text}
            </span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

function Found({
  self,
  drafted: { kind, site },
}: {
  readonly self: Self;
  readonly drafted: Drafted;
}) {
  const other: Kind = kind === 'video' ? 'bookmark' : 'video';
  return (
    <div className="-mt-3 flex min-h-9 items-center justify-between gap-3">
      <p className="min-w-0 truncate text-caption text-muted-foreground">
        {NAMES[kind]} · {site}
      </p>
      <Button
        variant="quiet"
        size="sm"
        flush="end"
        className="shrink-0"
        onClick={() => self.send({ _tag: 'Drafted', kind: other })}
      >
        It’s {other === 'video' ? 'a video' : 'a bookmark'}
      </Button>
    </div>
  );
}

const NEXT = ':next';

const FRESH = ':new';

function PlaceField({ self, draft }: Part) {
  const folders = foldersOf(self);
  const { next, folder } = draft;
  const [naming, setNaming] = useState(
    folder !== null && !folders.includes(folder),
  );
  const value = next ? NEXT : naming ? FRESH : (folder ?? UNSORTED);
  const places = [
    { value: NEXT, label: 'Up next' },
    { value: UNSORTED, label: 'Vault, unsorted' },
    ...folders.map((name) => ({ value: name, label: name })),
    { value: FRESH, label: 'New folder…' },
  ];
  return (
    <>
      <Select
        items={places}
        value={value}
        onValueChange={(place) => {
          if (place === null) return;
          setNaming(place === FRESH);
          self.send({
            _tag: 'Drafted',
            next: place === NEXT,
            folder: folders.includes(place) ? place : null,
          });
        }}
      >
        <Field>
          <FieldLabel>Save to</FieldLabel>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
        </Field>
        <SelectContent>
          {places.map((place) => (
            <SelectItem key={place.value} value={place.value}>
              {place.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value === FRESH && (
        <Field>
          <FieldLabel>Folder’s name</FieldLabel>
          <Input
            autoComplete="off"
            enterKeyHint="done"
            maxLength={FOLDER_MAX}
            value={folder ?? ''}
            onChange={(event) =>
              self.send({
                _tag: 'Drafted',
                folder: event.currentTarget.value,
              })
            }
          />
        </Field>
      )}
    </>
  );
}

function ComputerField({ self }: { readonly self: Self }) {
  const { computers } = self.props;
  const target = targetOf(self);
  if (computers.length < 2) return null;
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
      <DialogBar>
        <DialogTitle>Add to Library</DialogTitle>
        <Button type="submit" disabled={!canSaveOf(self)}>
          Save
        </Button>
      </DialogBar>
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
            <Found self={self} drafted={drafted} />
            <Wants self={self} draft={draft} kind={drafted.kind} />
            <PlaceField self={self} draft={draft} />
            <ComputerField self={self} />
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
