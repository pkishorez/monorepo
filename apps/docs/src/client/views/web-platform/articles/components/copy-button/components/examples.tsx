import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Card, Cards } from '../../../shared/panel/index.ts';

const EXAMPLES = [
  {
    title: 'Beside a command',
    about: 'An icon alone, named by its label.',
    code: '<CopyButton text="npx ke-connect" label="Copy the command" />',
    shown: (
      <div className="flex min-w-0 items-center gap-1 rounded-lg bg-background ps-3">
        <code className="min-w-0 font-mono text-caption wrap-anywhere">
          npx ke-connect
        </code>
        <CopyButton text="npx ke-connect" label="Copy the command" />
      </div>
    ),
  },
  {
    title: 'Under an answer',
    about: 'Its icon on the text’s edge, with flush="start".',
    code: '<CopyButton text={answer} label="Copy the answer" flush="start" />',
    shown: (
      <div className="flex w-full max-w-56 flex-col items-start gap-1">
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
      <div className="flex w-full max-w-56 items-center justify-between">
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
    <Cards>
      {EXAMPLES.map(({ title, about, code, shown }) => (
        <Card key={title} title={title} about={about} code={code}>
          {shown}
        </Card>
      ))}
    </Cards>
  );
}
