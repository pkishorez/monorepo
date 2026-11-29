import { DownloadIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * What UI SDK gives every Button, drawn: an icon beside the label,
 * pending while its Promise runs, disabled, and a link.
 */

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const STATES = [
  {
    title: 'With an icon',
    about: 'An icon before the label, at 16px.',
    button: (
      <Button variant="secondary">
        <DownloadIcon aria-hidden="true" />
        Export
      </Button>
    ),
  },
  {
    title: 'Pending',
    about: 'Press it: a spinner over the label until the work is done.',
    button: <Button onClick={() => wait(2000)}>Save changes</Button>,
  },
  {
    title: 'Disabled',
    about:
      'Faded and out of the tab order. Press it: it shakes, and does nothing.',
    button: <Button disabled>Save changes</Button>,
  },
  {
    title: 'A link',
    about: 'A real link drawn as a button, so it can open in a new tab.',
    button: (
      <Button variant="secondary" render={<a href="#composing-it" />}>
        How buttons combine
      </Button>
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
            <div className="flex h-20 items-center justify-center rounded-lg bg-muted/50">
              {state.button}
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
