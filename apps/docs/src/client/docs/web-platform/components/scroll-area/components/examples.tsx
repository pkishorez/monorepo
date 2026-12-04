import { ScrollArea } from '@kestack/web-platform/ui/components/scroll-area';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Three scroll areas: a list that scrolls down, a row of cards that
 * scrolls sideways, and a grid too wide and too tall that scrolls both
 * ways. Each is given its size by what holds it.
 */

const RELEASES = Array.from({ length: 30 }, (_, index) => `v1.${30 - index}.0`);

const PHOTOS = Array.from({ length: 12 }, (_, index) => `Photo ${index + 1}`);

const CELLS = Array.from({ length: 12 * 12 }, (_, index) => index);

function List() {
  return (
    <ScrollArea
      className="h-56 rounded-lg border border-border"
      role="region"
      aria-label="Releases"
    >
      <ul className="flex flex-col p-1">
        {RELEASES.map((release) => (
          <li
            key={release}
            className="rounded-md px-3 py-2 font-mono text-caption"
          >
            {release}
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}

function Row() {
  return (
    <ScrollArea
      orientation="horizontal"
      className="rounded-lg border border-border"
      role="region"
      aria-label="Photos"
    >
      <ul className="flex w-max gap-2 p-2 pb-3">
        {PHOTOS.map((photo) => (
          <li
            key={photo}
            className="flex size-24 shrink-0 items-end rounded-md bg-muted p-2 text-caption text-muted-foreground"
          >
            {photo}
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}

function Grid() {
  return (
    <ScrollArea
      orientation="both"
      className="h-56 rounded-lg border border-border"
      role="region"
      aria-label="Seats"
    >
      <div className="grid w-max grid-cols-12 gap-1 p-2">
        {CELLS.map((cell) => (
          <span
            key={cell}
            className="flex size-12 items-center justify-center rounded-md bg-muted font-mono text-caption text-muted-foreground"
          >
            {cell + 1}
          </span>
        ))}
      </div>
    </ScrollArea>
  );
}

const EXAMPLES = [
  {
    title: 'Down',
    about: 'A list in a fixed height, the default.',
    shown: <List />,
  },
  {
    title: 'Sideways',
    about: 'A row of cards, as wide as it needs.',
    shown: <Row />,
  },
  {
    title: 'Both ways',
    about: 'A grid too wide and too tall for its box.',
    shown: <Grid />,
  },
];

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3">
        {EXAMPLES.map((example) => (
          <article
            key={example.title}
            className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4"
          >
            {example.shown}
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
