import { CircleAlertIcon } from 'lucide-react';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { folderName, shortFolder } from './place.js';

export function BuildRow({
  folder,
  line,
  onCancel,
}: {
  readonly folder: string;
  readonly line: string;
  readonly onCancel: () => void;
}) {
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>
            <span role="status">Building {folderName(folder)}…</span>
          </ListTitle>
          <ListCaption>{line || shortFolder(folder)}</ListCaption>
        </ListText>
        <Button size="sm" variant="quiet" className="-mr-2" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </ListItem>
  );
}

export function BuildFailure({
  title,
  message,
  onRetry,
  onDismiss,
}: {
  readonly title: string;
  readonly message: string;
  readonly onRetry: () => void;
  readonly onDismiss: () => void;
}) {
  const [reason = '', ...output] = message.split('\n');
  return (
    <section
      role="alert"
      className="flex flex-col gap-3 rounded-card border border-border p-4"
    >
      <div className="flex gap-3">
        <CircleAlertIcon
          aria-hidden
          className="mt-0.5 size-5 shrink-0 text-destructive"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-control">{title}</h2>
          <p className="text-label font-normal text-pretty text-muted-foreground">
            {reason}
          </p>
        </div>
      </div>
      {output.length > 0 && (
        <div className="max-h-72 overflow-y-auto rounded-inset">
          <Code>{output.join('\n')}</Code>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="quiet" onClick={onDismiss}>
          Dismiss
        </Button>
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </section>
  );
}
