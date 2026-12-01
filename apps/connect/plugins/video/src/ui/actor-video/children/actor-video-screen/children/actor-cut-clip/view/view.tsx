import type { KeyboardEvent } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { useWide } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  clipAboutOf,
  clipBlockOf,
  clipNoteOf,
  clipTitleOf,
  clipUrlOf,
  type CutClipShape,
} from '../logic/shared/index.ts';
import { ClipFrame, ClipPlayer } from './clip.tsx';

type Self = ViewPropsOf<typeof CutClipShape>;

function Stage(self: Self) {
  const { model, props, send } = self;
  const url = clipUrlOf(self);
  const blocked = clipBlockOf(self);
  if (model.clip !== null && url !== null && props.removal !== null)
    return (
      <ClipPlayer
        key={url}
        src={url}
        label={clipTitleOf(self)}
        removed={model.clip.removed}
        note={clipNoteOf(self)}
      />
    );
  if (model.problem !== null)
    return (
      <ClipFrame note={blocked}>
        <div
          role="alert"
          className="flex flex-col items-center gap-3 px-6 text-center"
        >
          <p className="text-caption text-balance text-failed-foreground">
            {model.problem}
          </p>
          <Button
            variant="surface"
            disabled={blocked !== null}
            onClick={() => send({ _tag: 'RetryAsked' })}
          >
            Try again
          </Button>
        </div>
      </ClipFrame>
    );
  return (
    <ClipFrame>
      {blocked === null ? (
        <p
          role="status"
          className="flex items-center gap-2 text-caption text-muted-foreground"
        >
          <Spinner aria-hidden />
          Preparing clip…
        </p>
      ) : (
        <p className="px-6 text-center text-caption text-balance text-muted-foreground">
          {blocked}
        </p>
      )}
    </ClipFrame>
  );
}

const SEEKING = 'video, input, textarea, select, [role="slider"]';

export function Body(self: Self) {
  const { props, send } = self;
  const about = clipAboutOf(self);
  const wide = useWide();
  const move = (n: number | null) => {
    if (n !== null) send({ _tag: 'MoveAsked', n });
  };
  const keyed = (event: KeyboardEvent<HTMLElement>) => {
    if (!wide || event.defaultPrevented) return;
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey)
      return;
    if (event.target instanceof Element && event.target.closest(SEEKING))
      return;
    if (event.key === 'ArrowLeft') move(props.previous);
    else if (event.key === 'ArrowRight') move(props.next);
    else return;
    event.preventDefault();
  };
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DrawerContent className="sm:max-w-xl" onKeyDown={keyed}>
        <DrawerTitle>
          <span className="tabular-nums">{clipTitleOf(self)}</span>
        </DrawerTitle>
        {about !== null && (
          <DrawerDescription>
            {about.reason !== null && (
              <>
                {about.reason}
                <br />
              </>
            )}
            <span className="tabular-nums">{about.span}</span>
          </DrawerDescription>
        )}
        <Stage {...self} />
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            disabled={props.previous === null}
            aria-keyshortcuts={wide ? 'ArrowLeft' : undefined}
            title={wide ? 'Previous (←)' : undefined}
            flush="start"
            onClick={() => move(props.previous)}
          >
            <ChevronLeftIcon aria-hidden />
            Previous
          </Button>
          <Button
            variant="ghost"
            disabled={props.next === null}
            aria-keyshortcuts={wide ? 'ArrowRight' : undefined}
            title={wide ? 'Next (→)' : undefined}
            flush="end"
            onClick={() => move(props.next)}
          >
            Next
            <ChevronRightIcon aria-hidden />
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
