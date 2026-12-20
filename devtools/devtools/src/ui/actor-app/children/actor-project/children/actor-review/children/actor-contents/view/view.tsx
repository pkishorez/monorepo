import { ChevronLeftIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { useShortcut } from '@kestack/web-platform/ui/blocks/page';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { useLarge } from '@kestack/web-platform/ui/foundations';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { ContentsShape } from '../shape.js';
import { shownOf } from '../shared/index.js';

type Self = ViewPropsOf<typeof ContentsShape>;

const LINES = [44, 70, 58, 82, 36, 64, 76, 50, 68, 40, 74, 56];

export function Body(self: Self) {
  const { root, props, send } = self;
  const large = useLarge();
  useShortcut('j', () => send({ _tag: 'NextAsked' }));
  useShortcut('k', () => send({ _tag: 'PreviousAsked' }));
  const at = props.path.lastIndexOf('/');
  const shown = shownOf(self);
  return (
    <div
      {...root}
      className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      <div className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b-(length:--hairline) border-border bg-background pr-2 pl-1 md:pl-3">
        {!large && <StackBack label="Back to the files" />}
        <span title={props.path} className="flex min-w-0 flex-1 text-label">
          <span className="truncate text-muted-foreground max-md:hidden">
            {props.path.slice(0, at + 1)}
          </span>
          <span className="shrink-0 truncate">{props.path.slice(at + 1)}</span>
        </span>
        <span className="shrink-0 text-caption text-muted-foreground">
          Unchanged
        </span>
        {large && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close the file"
            onClick={() => send({ _tag: 'Closed' })}
          >
            <XIcon aria-hidden />
          </Button>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {shown._tag === 'Loading' ? (
          <div
            aria-busy
            aria-label="Loading the file"
            className="flex flex-col py-3"
          >
            {LINES.map((width, line) => (
              <div key={line} className="flex h-5 items-center gap-3 px-3">
                <Skeleton className="h-3 w-6 shrink-0" />
                <Skeleton className="h-3" style={{ width: `${width}%` }} />
              </div>
            ))}
          </div>
        ) : shown._tag === 'Notice' ? (
          <p className="p-4 text-caption text-muted-foreground">{shown.text}</p>
        ) : (
          <div className="p-3">
            <Code language={props.path}>{shown.text}</Code>
          </div>
        )}
      </div>
      <div className="sticky bottom-0 z-20 box-content flex h-12 shrink-0 items-center gap-2 border-t-(length:--hairline) border-border bg-background px-3 pb-[env(safe-area-inset-bottom)]">
        {large && (
          <span className="flex items-center gap-1 text-caption text-muted-foreground">
            <Kbd>j</Kbd>
            <Kbd>k</Kbd>
            <span>changed files</span>
          </span>
        )}
        <span className="flex-1" />
        <Button
          variant="quiet"
          aria-label="Previous"
          onClick={() => send({ _tag: 'PreviousAsked' })}
        >
          <ChevronLeftIcon aria-hidden />
          {large && 'Previous'}
        </Button>
        <Button
          variant="secondary"
          className="w-36 justify-center"
          onClick={() => send({ _tag: 'NextAsked' })}
        >
          Next changed
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
    </div>
  );
}
