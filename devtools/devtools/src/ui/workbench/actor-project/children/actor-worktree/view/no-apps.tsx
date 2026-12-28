import { Code } from '@kestack/web-platform/ui/blocks/code';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { Shown } from '../shared/index.js';

export function Unreadable({
  what,
  message,
  onCheckAgain,
}: {
  readonly what: string;
  readonly message: string;
  readonly onCheckAgain: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-2">
      <p className="text-control">Couldn’t read its {what}.</p>
      <div className="w-full min-w-0">
        <Code>{message}</Code>
      </div>
      <Button variant="secondary" size="sm" onClick={onCheckAgain}>
        Check again
      </Button>
    </div>
  );
}

export function NoApps({
  shown,
}: {
  readonly shown: Exclude<Shown, { readonly _tag: 'Apps' }>;
}) {
  if (shown._tag === 'Loading')
    return (
      <div aria-busy className="flex flex-col gap-5 px-2 pt-6">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-5 w-40" />
        ))}
      </div>
    );
  if (shown._tag === 'Unreachable')
    return (
      <p role="alert" className="px-2 pt-6 text-control text-muted-foreground">
        {shown.message}
      </p>
    );
  return (
    <Empty>
      <EmptyTitle>
        {shown._tag === 'Gone' ? 'This worktree is gone' : 'No workbench.ts'}
      </EmptyTitle>
      <EmptyDescription>
        {shown._tag === 'Gone'
          ? 'Its folder is no longer on this computer.'
          : `Describe its apps in ${shown.path}/workbench.ts and they show here.`}
      </EmptyDescription>
    </Empty>
  );
}
