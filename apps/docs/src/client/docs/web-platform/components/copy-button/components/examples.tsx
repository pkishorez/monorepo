import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * CopyButton in the places it goes: an icon beside a command, an icon
 * under an answer, and words in a section's header. Press each: it says
 * it copied, then is a copy button again.
 */

const EXAMPLES = [
  {
    title: 'Beside a command',
    about: 'An icon alone, named by its label.',
    code: '<CopyButton text="npx ke-connect" label="Copy the command" />',
    shown: (
      <div className="flex items-center gap-1 rounded-lg bg-background ps-3">
        <code className="font-mono text-caption">npx ke-connect</code>
        <CopyButton text="npx ke-connect" label="Copy the command" />
      </div>
    ),
  },
  {
    title: 'Under an answer',
    about: 'Its icon on the text’s edge, with flush="start".',
    code: '<CopyButton text={answer} label="Copy the answer" flush="start" />',
    shown: (
      <div className="flex w-56 flex-col items-start gap-1">
        <p className="text-body">The meeting moved to Thursday.</p>
        <CopyButton
          text="The meeting moved to Thursday."
          label="Copy the answer"
          flush="start"
        />
      </div>
    ),
  },
  {
    title: 'With words',
    about: 'In a header, where an icon alone would be unclear.',
    code: '<CopyButton text={log} label="Copy the log">Copy</CopyButton>',
    shown: (
      <div className="flex w-56 items-center justify-between">
        <span className="text-label">Log</span>
        <CopyButton text="started" label="Copy the log" flush="end">
          Copy
        </CopyButton>
      </div>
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
            <div className="flex h-28 items-center justify-center rounded-lg bg-muted/50">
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
