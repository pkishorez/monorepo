import { Switch } from '@kestack/web-platform/ui/components/switch';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Every state a Switch shows, each in a label with its text, as an app
 * draws it: off, on, disabled and invalid.
 */

const STATES = [
  {
    title: 'Off',
    about:
      'The thumb at the start, on a grey track. Tap it or its text to turn it on.',
    toggle: <Switch />,
    label: 'Airplane mode',
  },
  {
    title: 'On',
    about: 'The thumb slides to the end, on the primary color.',
    toggle: <Switch defaultChecked />,
    label: 'Wi-Fi',
  },
  {
    title: 'Disabled',
    about:
      'Faded and out of the tab order. Press it: it shakes, and stays as it is.',
    toggle: <Switch defaultChecked disabled />,
    label: 'Security alerts',
  },
  {
    title: 'Invalid',
    about: 'A destructive border, while a required switch is off.',
    toggle: <Switch aria-invalid required />,
    label: 'Two-factor sign-in',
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
                {state.label}
                {state.toggle}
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
