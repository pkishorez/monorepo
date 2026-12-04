import { useId } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { Strength } from '@kestack/connect-plugin-video/api';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Input, InputGroup } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  chosenOf,
  isPickingOf,
  type NewVideoShape,
  refusalOf,
  STRENGTHS,
  strengthOf,
} from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof NewVideoShape>;

const prefersKeyboard = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;

const canPaste = () =>
  typeof navigator !== 'undefined' &&
  typeof navigator.clipboard?.readText === 'function';

const isStrength = (value: string): value is Strength =>
  STRENGTHS.some(({ strength }) => strength === value);

function Link({ self, id }: { readonly self: Self; readonly id: string }) {
  const { model, send } = self;
  const problem = model.problem;
  const paste = () =>
    navigator.clipboard.readText().then(
      (text) => send({ _tag: 'LinkChanged', link: text.trim() }),
      () => undefined,
    );
  return (
    <Field invalid={problem !== null}>
      <FieldLabel htmlFor={id}>YouTube link</FieldLabel>
      <InputGroup>
        <Input
          id={id}
          name="link"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder="youtube.com/watch?v=…"
          value={model.link}
          readOnly={model.creating}
          onValueChange={(link) => send({ _tag: 'LinkChanged', link })}
          data-1p-ignore
        />
        {canPaste() && (
          <Button
            variant="quiet"
            size="xs"
            flush="end"
            disabled={model.creating}
            onClick={paste}
          >
            Paste
          </Button>
        )}
      </InputGroup>
      {problem !== null && (
        <FieldError>
          {problem}
          {model.existing !== null && (
            <>
              {' '}
              <button
                type="button"
                onClick={() => send({ _tag: 'ExistingOpened' })}
                className="relative font-medium text-foreground underline underline-offset-2 touch-manipulation select-none after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Open it
              </button>
            </>
          )}
        </FieldError>
      )}
    </Field>
  );
}

function Strengths({ self }: { readonly self: Self }) {
  return (
    <FieldSet>
      <FieldLegend>How much to cut</FieldLegend>
      <RadioGroup
        aria-label="How much to cut"
        value={strengthOf(self)}
        onValueChange={(value) => {
          if (value !== null && isStrength(value))
            self.send({ _tag: 'StrengthPicked', strength: value });
        }}
      >
        {STRENGTHS.map(({ strength, title, about }) => (
          <Label key={strength} className="items-start">
            <Radio
              value={strength}
              disabled={self.model.creating}
              className="pointer-fine:mt-0.5"
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span>{title}</span>
              <span className="text-caption text-pretty text-muted-foreground">
                {about}
              </span>
            </span>
          </Label>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

function RunOn({ self }: { readonly self: Self }) {
  const chosen = chosenOf(self);
  return (
    <FieldSet>
      <FieldLegend>Run on</FieldLegend>
      <RadioGroup
        aria-label="Run on"
        value={chosen?.key ?? ''}
        onValueChange={(key) => {
          if (key) self.send({ _tag: 'InstancePicked', key });
        }}
      >
        {self.props.choices.map((choice) => (
          <Label key={choice.key} className="items-start">
            <Radio
              value={choice.key}
              disabled={choice.reason !== null || self.model.creating}
              className="pointer-fine:mt-0.5"
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span
                className={
                  choice.reason === null
                    ? 'wrap-anywhere'
                    : 'wrap-anywhere text-muted-foreground'
                }
              >
                {choice.computerName}{' '}
                <span className="text-muted-foreground">/</span> {choice.name}
              </span>
              {choice.reason !== null && (
                <span className="text-caption text-pretty text-muted-foreground">
                  {choice.reason}
                </span>
              )}
            </span>
          </Label>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

export function Body(self: Self) {
  const { model, send } = self;
  const linkId = useId();
  const chosen = chosenOf(self);
  const refusal = refusalOf(self);
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DrawerContent
        initialFocus={() =>
          prefersKeyboard() ? document.getElementById(linkId) : null
        }
      >
        <DrawerTitle>New video</DrawerTitle>
        <DrawerDescription>
          {chosen === null || isPickingOf(self)
            ? 'Video makes a shorter cut, a transcript and a summary.'
            : `It runs on ${chosen.computerName} · ${chosen.name}.`}
        </DrawerDescription>
        <form
          noValidate
          aria-busy={model.creating}
          onSubmit={(event) => {
            event.preventDefault();
            send({ _tag: 'CreateAsked' });
          }}
          className="flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain pt-4"
        >
          <Link self={self} id={linkId} />
          <Strengths self={self} />
          {isPickingOf(self) && <RunOn self={self} />}
          <div className="flex flex-col gap-2">
            <Button
              type="submit"
              disabled={model.creating || refusal !== null}
              className="w-full"
            >
              {model.creating && <Spinner aria-hidden />}
              Shorten video
            </Button>
            {refusal !== null && (
              <p className="text-center text-caption text-pretty text-muted-foreground">
                {refusal}
              </p>
            )}
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
