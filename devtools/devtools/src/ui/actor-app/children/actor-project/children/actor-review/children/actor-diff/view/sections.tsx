import { ChevronRightIcon } from 'lucide-react';
import { memo, useEffect, useRef } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type {
  ChangedFile,
  FileReview,
} from '../../../../../../../../../server/rpc/contract/index.js';
import { Lines } from '../../../../../../../view/shared/index.js';
import { COLOUR, Since } from '../../../view/shared/index.js';
import type { DiffShape } from '../shape.js';
import {
  fileIn,
  openIn,
  pathsIn,
  relativeOf,
  splitOf,
  statesIn,
} from '../shared/index.js';
import { Patch } from './patch.js';

type Self = ViewPropsOf<typeof DiffShape>;

type Send = Self['send'];

export function Sections(self: Self) {
  const open = openIn(self);
  const states = statesIn(self);
  return (
    <div>
      {pathsIn(self).map((path) => {
        const file = fileIn(self, path);
        if (file === undefined) return null;
        return path === open ? (
          <section key={path} aria-label={relativeOf(self, path)}>
            <Head
              file={file}
              relative={relativeOf(self, path)}
              state={states.get(path) ?? null}
              open
              send={self.send}
            />
            <Patch {...self} path={path} />
          </section>
        ) : (
          <Head
            key={path}
            file={file}
            relative={relativeOf(self, path)}
            state={states.get(path) ?? null}
            open={false}
            send={self.send}
          />
        );
      })}
    </div>
  );
}

const Head = memo(function Head({
  file,
  relative,
  state,
  open,
  send,
}: {
  readonly file: ChangedFile;
  readonly relative: string;
  readonly state: FileReview | null;
  readonly open: boolean;
  readonly send: Send;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  const reviewed = state === 'reviewed';
  const { folder, name } = splitOf(relative);
  return (
    <div
      ref={box}
      className={cn(
        'sticky top-0 z-10 flex h-10 items-center gap-2 border-b-(length:--hairline) border-border bg-background pr-3 pl-1 [contain-intrinsic-size:auto_2.5rem]',
        !open && '[content-visibility:auto]',
        reviewed && !open && 'opacity-55',
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => send({ _tag: 'SectionToggled', path: file.path })}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-sm px-1 text-left outline-none hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <ChevronRightIcon
          aria-hidden
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none',
            open && 'rotate-90',
          )}
        />
        <span
          className={cn(
            'flex min-w-0 font-mono text-label',
            COLOUR[file.status],
          )}
        >
          <span className="truncate opacity-70 max-md:hidden">{folder}</span>
          <span className="shrink-0">{name}</span>
        </span>
        <Since state={state} />
      </button>
      <Lines added={file.added} removed={file.removed} />
      <span className="flex w-32 shrink-0 justify-end">
        {open && !reviewed && (
          <Button
            size="sm"
            className="max-md:hidden"
            onClick={() => send({ _tag: 'ViewedNext' })}
          >
            ✓ Viewed, next
          </Button>
        )}
        <Checkbox
          className={cn(
            'relative after:absolute after:-inset-3',
            open && !reviewed && 'md:hidden',
          )}
          aria-label={`Reviewed ${file.path}`}
          checked={reviewed}
          onCheckedChange={() =>
            send({ _tag: 'Marked', paths: [file.path], reviewed: !reviewed })
          }
        />
      </span>
    </div>
  );
});
