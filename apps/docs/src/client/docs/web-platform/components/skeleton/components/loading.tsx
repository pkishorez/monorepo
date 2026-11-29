import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A short list of messages. Reload shows skeletons in the shape of each
 * row for a second and a half; the rows land where the skeletons were,
 * and nothing moves.
 */

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const MESSAGES = [
  { from: 'Hollis Grant', text: 'Can you review the draft?' },
  { from: 'Inès Moreau', text: 'The invoice is sent.' },
  { from: 'Sam Okafor', text: 'Lunch on Friday?' },
];

function Row({
  loading,
  from,
  text,
}: {
  readonly loading: boolean;
  readonly from: string;
  readonly text: string;
}) {
  if (loading)
    return (
      <li className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-48" />
        </div>
      </li>
    );
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-label text-secondary-foreground">
        {from.charAt(0)}
      </span>
      <div className="flex flex-1 flex-col">
        <span className="text-label">{from}</span>
        <span className="text-caption text-muted-foreground">{text}</span>
      </div>
    </li>
  );
}

export function Loading() {
  const [loading, setLoading] = useState(false);
  const reload = async () => {
    setLoading(true);
    await wait(1500);
    setLoading(false);
  };
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <ul
          aria-busy={loading}
          aria-label="Messages"
          className="flex flex-col gap-4 rounded-xl border border-border p-4"
        >
          {MESSAGES.map((message) => (
            <Row key={message.from} loading={loading} {...message} />
          ))}
        </ul>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={reload}>
            Reload messages
          </Button>
        </div>
      </div>
    </Panel>
  );
}
