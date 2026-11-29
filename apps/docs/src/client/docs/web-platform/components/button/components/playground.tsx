import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import {
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
} from '@kestack/web-platform/ui/components/button';
import type {
  ButtonSize,
  ButtonVariant,
} from '@kestack/web-platform/ui/components/button';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * One Button and the choices that change it: its variant, its size, its
 * label and whether it is disabled, with the code that draws it. Pressing
 * it runs a second and a half of pretend work, so it shows pending. The
 * choices are Buttons too: ghost, and secondary when chosen.
 */

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  readonly options: ReadonlyArray<{ readonly name: T; readonly title: string }>;
  readonly value: T;
  readonly onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <Button
          key={option.name}
          variant={option.name === value ? 'secondary' : 'ghost'}
          aria-pressed={option.name === value}
          onClick={() => onChange(option.name)}
        >
          {option.title}
        </Button>
      ))}
    </div>
  );
}

const codeOf = (
  variant: ButtonVariant,
  size: ButtonSize,
  disabled: boolean,
  label: string,
) => {
  const props = [
    variant === 'primary' ? '' : ` variant="${variant}"`,
    size === 'default' ? '' : ` size="${size}" aria-label="Add"`,
    disabled ? ' disabled' : '',
    ' onClick={save}',
  ].join('');
  const inside = size === 'icon' ? '<PlusIcon />' : label;
  return `<Button${props}>${inside}</Button>`;
};

export function Playground() {
  const [variant, setVariant] = useState<ButtonVariant>('primary');
  const [size, setSize] = useState<ButtonSize>('default');
  const [disabled, setDisabled] = useState(false);
  const [label, setLabel] = useState('Save changes');
  const icon = size === 'icon';
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <div className="flex min-h-36 items-center justify-center rounded-xl bg-muted/50 p-6">
          <Button
            variant={variant}
            size={size}
            disabled={disabled}
            aria-label={icon ? 'Add' : undefined}
            onClick={() => wait(1500)}
          >
            {icon ? <PlusIcon /> : label || 'Label'}
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
          <span className="text-caption text-muted-foreground">Variant</span>
          <Choice
            label="Variant"
            options={BUTTON_VARIANTS}
            value={variant}
            onChange={setVariant}
          />
          <span className="text-caption text-muted-foreground">Size</span>
          <Choice
            label="Size"
            options={BUTTON_SIZES}
            value={size}
            onChange={setSize}
          />
          <span className="text-caption text-muted-foreground">State</span>
          <Choice
            label="State"
            options={[
              { name: 'enabled', title: 'Enabled' },
              { name: 'disabled', title: 'Disabled' },
            ]}
            value={disabled ? 'disabled' : 'enabled'}
            onChange={(state) => setDisabled(state === 'disabled')}
          />
          <label
            htmlFor="playground-label"
            className="text-caption text-muted-foreground"
          >
            Label
          </label>
          <input
            id="playground-label"
            value={label}
            disabled={icon}
            onChange={(event) => setLabel(event.target.value)}
            className="h-11 rounded-lg border border-input bg-background px-3 text-body disabled:opacity-50 pointer-fine:h-9 pointer-fine:text-label"
          />
        </div>
        <pre className="overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-caption">
          {codeOf(variant, size, disabled, label || 'Label')}
        </pre>
      </div>
    </Panel>
  );
}
