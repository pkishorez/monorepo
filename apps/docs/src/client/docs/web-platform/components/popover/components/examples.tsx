import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Two popovers, each opened from a Button: one that dims the page while
 * a name is changed, and one beside the page, which stays usable.
 */

function Rename() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="secondary" />}>
        Rename
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>Rename project</PopoverTitle>
        <Field>
          <FieldLabel>Name</FieldLabel>
          <Input defaultValue="Website redesign" />
        </Field>
        <PopoverClose render={<Button />}>Save name</PopoverClose>
      </PopoverContent>
    </Popover>
  );
}

function About() {
  return (
    <Popover modal={false}>
      <PopoverTrigger render={<Button variant="ghost" />}>
        What is a seat?
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>Seats</PopoverTitle>
        <PopoverDescription>
          A seat is one person who can edit. People who only view are free.
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}

const EXAMPLES = [
  {
    title: 'A small task',
    about: 'The page dims and holds still until the name is saved or left.',
    popover: <Rename />,
  },
  {
    title: 'Beside the page',
    about: 'Not modal: no dim, and the page stays usable.',
    popover: <About />,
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
              {example.popover}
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
