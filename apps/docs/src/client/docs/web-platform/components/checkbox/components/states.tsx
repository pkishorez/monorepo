import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Every state a Checkbox shows, each in a label with its text, as an app
 * draws it: unchecked, checked, indeterminate, disabled and invalid.
 */

const STATES = [
  {
    title: 'Unchecked',
    about: 'An empty box. Tap it or its text to check it.',
    checkbox: <Checkbox />,
    label: 'Email me a receipt',
  },
  {
    title: 'Checked',
    about: 'Filled in the primary color, with a check.',
    checkbox: <Checkbox defaultChecked />,
    label: 'Remember this device',
  },
  {
    title: 'Indeterminate',
    about: 'A dash: some of a group is checked. A tap checks it.',
    checkbox: <Checkbox defaultChecked="indeterminate" />,
    label: 'Select all',
  },
  {
    title: 'Disabled',
    about:
      'Faded, out of the tab order, and left out of the form. Press it: it shakes.',
    checkbox: <Checkbox defaultChecked disabled />,
    label: 'Security alerts',
  },
  {
    title: 'Invalid',
    about: 'A destructive border, while a required box is unchecked.',
    checkbox: <Checkbox aria-invalid required />,
    label: 'Accept the terms',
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
            <div className="flex h-20 items-center justify-center rounded-lg bg-muted/50">
              <label className="flex items-center gap-3 text-body">
                {state.checkbox}
                {state.label}
              </label>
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
