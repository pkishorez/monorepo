import { useLayoutEffect, useRef } from 'react';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { linked } from '../shared/index.js';

const NEAR_THE_END = 24;

export function Log({ text }: { readonly text: string }) {
  const box = useRef<HTMLDivElement>(null);
  const follows = useRef(true);
  useLayoutEffect(() => {
    const element = box.current;
    if (element !== null && follows.current)
      element.scrollTop = element.scrollHeight;
  }, [text]);
  return (
    <section aria-label="Log" className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between">
        <h2 className="text-caption font-medium text-muted-foreground">Log</h2>
        {text !== '' && <CopyButton text={text} label="Copy the log" />}
      </div>
      {text === '' ? (
        <p className="text-label font-normal text-muted-foreground">
          Start it to see what it prints here.
        </p>
      ) : (
        <div
          ref={box}
          tabIndex={0}
          role="log"
          onScroll={({ currentTarget }) => {
            const { scrollHeight, scrollTop, clientHeight } = currentTarget;
            follows.current =
              scrollHeight - scrollTop - clientHeight < NEAR_THE_END;
          }}
          className="max-h-[60dvh] overflow-auto overscroll-contain rounded-surface bg-muted px-4 py-3 outline-none focus-visible:outline-2 focus-visible:outline-ring"
        >
          <pre className="font-mono text-[13px] leading-[1.375rem] break-words whitespace-pre-wrap">
            {linked(text).map(({ text: piece, url }, at) =>
              url === null ? (
                <span key={at}>{piece}</span>
              ) : (
                <a
                  key={at}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-inset break-all underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {piece}
                </a>
              ),
            )}
          </pre>
        </div>
      )}
    </section>
  );
}
