import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import type { ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Every state a RadioGroup shows, each a small group of labelled radios,
 * as an app draws it: one checked, none checked yet, one option disabled,
 * and invalid.
 */

const SPEEDS = [
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
];

function Option({
  value,
  children,
  disabled = false,
  invalid = false,
}: {
  readonly value: string;
  readonly children: ReactNode;
  readonly disabled?: boolean;
  readonly invalid?: boolean;
}) {
  return (
    <label className="flex items-center gap-3 text-body">
      <Radio value={value} disabled={disabled} aria-invalid={invalid} />
      {children}
    </label>
  );
}

const STATES = [
  {
    title: 'Checked',
    about: 'A dot in the chosen radio. Arrow keys move it.',
    group: (
      <RadioGroup aria-label="Shipping speed" defaultValue="standard">
        {SPEEDS.map((speed) => (
          <Option key={speed.value} value={speed.value}>
            {speed.label}
          </Option>
        ))}
      </RadioGroup>
    ),
  },
  {
    title: 'Nothing chosen yet',
    about: 'Every circle empty, until a tap picks one.',
    group: (
      <RadioGroup aria-label="Shipping speed">
        {SPEEDS.map((speed) => (
          <Option key={speed.value} value={speed.value}>
            {speed.label}
          </Option>
        ))}
      </RadioGroup>
    ),
  },
  {
    title: 'A disabled option',
    about: 'Faded, and arrow keys pass over it. Press it: it shakes.',
    group: (
      <RadioGroup aria-label="Backups" defaultValue="daily">
        <Option value="hourly" disabled>
          Hourly
        </Option>
        <Option value="daily">Daily</Option>
      </RadioGroup>
    ),
  },
  {
    title: 'Invalid',
    about: 'Destructive borders, while a required group has no choice.',
    group: (
      <RadioGroup aria-label="Order updates" required>
        <Option value="email" invalid>
          Email
        </Option>
        <Option value="sms" invalid>
          SMS
        </Option>
      </RadioGroup>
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
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex min-h-32 items-center justify-center rounded-lg bg-muted/50 p-4">
              {state.group}
            </div>
            <div className="space-y-1">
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
