import { useLayoutEffect, useRef } from 'react';
import { ArrowDownIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { isHeard, linesOf, type VideoLogShape } from '../logic/shared/index.ts';

const END_SLACK = 8;

export function Body(self: ViewPropsOf<typeof VideoLogShape>) {
  const { model, send } = self;
  const lines = linesOf(self);
  const box = useRef<HTMLDivElement>(null);
  const last = lines.at(-1)?.id ?? null;

  useLayoutEffect(() => {
    const at = box.current;
    if (model.following && at) at.scrollTop = at.scrollHeight;
  }, [model.following, last]);

  const scrolled = () => {
    const at = box.current;
    if (!at) return;
    const atEnd = at.scrollHeight - at.scrollTop - at.clientHeight <= END_SLACK;
    if (atEnd !== model.following)
      send({ _tag: 'FollowChanged', following: atEnd });
  };

  return (
    <div className="relative">
      <div
        ref={box}
        role="log"
        aria-label="Log"
        aria-live="off"
        tabIndex={0}
        onScroll={scrolled}
        className="max-h-60 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl bg-muted p-3 font-mono text-[12px] leading-[18px] whitespace-pre-wrap [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {lines.length === 0 ? (
          <p className="text-muted-foreground">
            {isHeard(self) ? 'Nothing logged yet.' : 'Getting the log…'}
          </p>
        ) : (
          lines.map((line) => <p key={line.id}>{line.text}</p>)
        )}
      </div>
      {!model.following && (
        <Button
          variant="surface"
          size="xs"
          onClick={() => send({ _tag: 'FollowChanged', following: true })}
          className="absolute bottom-2 left-1/2 -translate-x-1/2"
        >
          <ArrowDownIcon aria-hidden />
          Latest
        </Button>
      )}
    </div>
  );
}
