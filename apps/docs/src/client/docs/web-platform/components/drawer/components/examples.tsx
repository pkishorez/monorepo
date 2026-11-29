import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { Label } from '@kestack/web-platform/ui/components/field';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Two drawers: a short one of settings, and a long one whose text
 * scrolls inside it before the sheet itself moves. Each is a sheet on a
 * phone and a dialog on anything larger.
 */

const FILTERS = ['Unread only', 'With attachments', 'From people I know'];

function Filters() {
  return (
    <Drawer>
      <DrawerTrigger render={<Button variant="secondary" />}>
        Filters
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Filters</DrawerTitle>
        <DrawerDescription>Narrow down what the inbox shows.</DrawerDescription>
        <div className="flex flex-col gap-4">
          {FILTERS.map((filter) => (
            <Label key={filter} className="justify-between">
              {filter}
              <Switch />
            </Label>
          ))}
        </div>
        <DrawerActions>
          <DrawerClose render={<Button />}>Show messages</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

const TERMS = [
  'These terms cover your use of the service. By making an account, you agree to them.',
  'You answer for what you upload, and for keeping your password safe. Tell us at once if someone else has used your account.',
  'We may change the service, and these terms, as it grows. When a change affects you, we write to you 30 days before it starts.',
  'You can stop at any time. We keep your data for 30 days after you close your account, so you can take it with you, and then delete it.',
  'The service comes as it is. As far as the law allows, we are not liable for lost profits or lost data.',
  'Your work stays yours. You give us only the right to store it and show it to the people you share it with.',
  'We look after your data as the privacy policy says. We never sell it, and we share it only with the services that run the product for us.',
  'A paid plan renews each month until you cancel it. You can cancel at any time, and you keep what you paid for until the month ends.',
  'Prices may change. We tell you 30 days before a new price applies to you, and you can cancel before it does.',
  'Do not use the service to break the law, to send spam, or to get into accounts that are not yours. We may close an account that does.',
  'We aim to be up at all hours, but we do not promise it. We tell you ahead of planned work that takes the service down.',
  'If we close the service, we give you 90 days of notice and a way to take your data with you.',
  'These terms follow the law of the country we are based in, and any dispute is heard in its courts.',
  'If you have a question about these terms, write to us. We read every message and reply within two working days.',
];

function Terms() {
  return (
    <Drawer>
      <DrawerTrigger render={<Button variant="secondary" />}>
        Read the terms
      </DrawerTrigger>
      <DrawerContent initialFocus="content">
        <DrawerTitle>Terms of service</DrawerTitle>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto text-body text-muted-foreground">
          {TERMS.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Decline
          </DrawerClose>
          <DrawerClose render={<Button />}>Accept terms</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

const EXAMPLES = [
  {
    title: 'A short task',
    about:
      'On a phone, as tall as what it holds: swipe it down, or tap outside.',
    drawer: <Filters />,
  },
  {
    title: 'Long content',
    about:
      'The text scrolls first; at its top, the same swipe moves the sheet.',
    drawer: <Terms />,
  },
];

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {EXAMPLES.map((example) => (
          <article
            key={example.title}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-lg bg-muted/50">
              {example.drawer}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">{example.title}</h4>
              <p className="text-caption text-muted-foreground">
                {example.about}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
