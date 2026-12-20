import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { Diff } from '@kestack/web-platform/ui/blocks/code';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Lines } from '../../../../../view/shared/index.js';
import {
  nextOf,
  openedFileOf,
  previousOf,
  progressIn,
  readOf,
} from '../shared/index.js';
import type { Self } from './self.js';

const languageOf = (path: string) => path.split('.').at(-1);

export function DiffScreen(self: Self) {
  const { model, send } = self;
  const path = model.opened ?? '';
  const file = openedFileOf(self);
  const reviewed = progressIn(self).states.get(path) === 'reviewed';
  const parts = path.split('/');
  const name = parts.pop() ?? path;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-14 shrink-0 items-center gap-2 border-b-(length:--hairline) border-border px-2">
        <StackBack label="Back to the files" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-mono text-label">{name}</span>
          <span className="truncate font-mono text-caption text-muted-foreground">
            {parts.join('/')}
          </span>
        </div>
        {file !== undefined && (
          <Lines added={file.added} removed={file.removed} />
        )}
        <label className="flex min-h-11 items-center gap-2 px-2 text-label">
          <Checkbox
            checked={reviewed}
            onCheckedChange={(checked) =>
              send({
                _tag: 'Marked',
                paths: [path],
                reviewed: checked === true,
              })
            }
          />
          Reviewed
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <Patch {...self} />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t-(length:--hairline) border-border px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Button
          variant="quiet"
          disabled={previousOf(self) === null}
          onClick={() => send({ _tag: 'PreviousAsked' })}
        >
          <ChevronLeftIcon aria-hidden />
          Previous
        </Button>
        <Button
          disabled={reviewed && nextOf(self) === null}
          onClick={() => send({ _tag: 'ReviewedNext' })}
        >
          {nextOf(self) === null ? 'Reviewed' : 'Reviewed, next'}
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function Patch(self: Self) {
  const read = readOf(self, 'patch');
  if (read._tag === 'Pending')
    return (
      <div aria-busy className="flex flex-col gap-2 p-4">
        {[0, 1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-4 w-full" />
        ))}
      </div>
    );
  if (read._tag === 'Failure' && read.value === null)
    return (
      <p className="p-4 text-caption text-destructive">{read.error.message}</p>
    );
  const patch = read.value?.patch ?? '';
  if (patch === '')
    return (
      <p className="p-4 text-caption text-muted-foreground">
        No lines changed: the file was renamed, or its mode changed.
      </p>
    );
  return <Diff patch={patch} language={languageOf(self.model.opened ?? '')} />;
}
