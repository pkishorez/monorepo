import { Button } from '@kestack/web-platform/ui/components/button';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Kbd in the places it goes: a key on its own, a shortcut shown as this
 * platform writes it, keys in a line of text, and a key inside a primary
 * button, where it takes the button's text color.
 */

const EXAMPLES = [
  {
    title: 'A key',
    about: 'Shown as it is given.',
    code: '<Kbd>Esc</Kbd>',
    shown: <Kbd>Esc</Kbd>,
  },
  {
    title: 'A shortcut',
    about: '⌘K on a Mac, Ctrl+K elsewhere.',
    code: '<Kbd keys="mod+k" />',
    shown: <Kbd keys="mod+k" />,
  },
  {
    title: 'In a sentence',
    about: 'In the color of the text around it.',
    code: '<Kbd>←</Kbd> <Kbd>→</Kbd> to move',
    shown: (
      <p className="flex items-center gap-1 text-body text-muted-foreground">
        <Kbd>←</Kbd>
        <Kbd>→</Kbd>
        <span className="ms-1">to move</span>
      </p>
    ),
  },
  {
    title: 'In a button',
    about: 'On the primary color, with no change.',
    code: '<Button>Start game <Kbd>Space</Kbd></Button>',
    shown: (
      <Button>
        Start game
        <Kbd>Space</Kbd>
      </Button>
    ),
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
            <div className="flex h-24 items-center justify-center rounded-lg bg-muted/50">
              {example.shown}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">{example.title}</h4>
              <p className="text-caption text-muted-foreground">
                {example.about}
              </p>
            </div>
            <code className="truncate font-mono text-caption text-muted-foreground">
              {example.code}
            </code>
          </article>
        ))}
      </div>
    </Panel>
  );
}
