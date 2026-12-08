import { DateTimePicker } from '@kestack/web-platform/ui/components/date-time-picker';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A date and time picker as a letter's opening uses it: from now to 50
 * years ahead, with presets a month, a year and ten years away.
 */

const later = (from: number, months: number) => {
  const date = new Date(from);
  date.setMonth(date.getMonth() + months);
  return date.getTime();
};

export function Examples() {
  const [now] = useState(() => Date.now());
  const [value, setValue] = useState<number | null>(null);
  return (
    <Panel>
      <div className="flex max-w-sm flex-col gap-6">
        <Field>
          <FieldLabel>Opens on</FieldLabel>
          <DateTimePicker
            value={value}
            onChange={setValue}
            min={now}
            max={later(now, 50 * 12)}
            presets={[
              { label: 'In a month', at: later(now, 1) },
              { label: 'In a year', at: later(now, 12) },
              { label: 'In 10 years', at: later(now, 120) },
            ]}
          />
          <FieldDescription>
            {value === null
              ? 'Nothing picked yet.'
              : `Epoch milliseconds: ${value}`}
          </FieldDescription>
        </Field>
      </div>
    </Panel>
  );
}
