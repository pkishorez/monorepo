import { memo, useCallback, useEffect, useRef } from 'react';
import type {
  Cut,
  Line as Said,
  Transcript as Heard,
  Version,
} from '../../../../../actions.ts';
import { Quiet } from './absent.tsx';
import { kindOf } from './cut-times.ts';
import { LINE, Time } from './summary.tsx';

const FOLLOW_AFTER = 4000;

const LONG = 10;

const cutAt = (cuts: ReadonlyArray<Cut>, at: number) =>
  cuts.find(
    ({ start, end }) => end - start > LONG && at >= start && at < end,
  ) ?? null;

const Line = memo(function Line({
  line: { start, text },
  cut,
  active,
  onPick,
}: {
  readonly line: Said;
  readonly cut: Cut | null;
  readonly active: boolean;
  readonly onPick: ((at: number) => void) | null;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={onPick === null}
        aria-current={active ? 'true' : undefined}
        onClick={() => onPick?.(start)}
        className={`${LINE} ${active ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        <Time at={start} />
        <span className="min-w-0 text-body text-pretty">
          <span className={cut === null ? '' : 'line-through opacity-60'}>
            {text}
          </span>
          {cut !== null && (
            <span
              role="img"
              aria-label={`Cut: ${kindOf(cut.kind).one}`}
              className="ml-2 inline-block size-2 rounded-full"
              style={{ background: kindOf(cut.kind).color }}
            />
          )}
        </span>
      </button>
    </li>
  );
});

const scrolls = (element: Element) => {
  const { overflowY } = getComputedStyle(element);
  return (
    (overflowY === 'auto' || overflowY === 'scroll') &&
    element.scrollHeight > element.clientHeight
  );
};

const scrollerOf = (line: Element) => {
  let at = line.parentElement;
  while (at !== null && !scrolls(at)) at = at.parentElement;
  return at;
};

const intoView = (line: Element | undefined) => {
  const scroller = line === undefined ? null : scrollerOf(line);
  if (line === undefined || scroller === null) return;
  const box = scroller.getBoundingClientRect();
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  scroller.scrollTo({
    top:
      scroller.scrollTop +
      line.getBoundingClientRect().top -
      box.top -
      box.height / 3,
    behavior: still ? 'auto' : 'smooth',
  });
};

export function Transcript({
  transcript,
  version,
  cuts,
  time,
  follows,
  onSeek,
}: {
  readonly transcript: Heard;
  readonly version: Version;
  readonly cuts: ReadonlyArray<Cut>;
  readonly time: number;
  readonly follows: boolean;
  readonly onSeek: ((at: number) => void) | null;
}) {
  const list = useRef<HTMLOListElement>(null);
  const touched = useRef(0);
  const lines = transcript.ready ? transcript.lines : [];
  const active = lines.findLastIndex(({ start }) => start <= time + 0.1);
  useEffect(() => {
    if (!follows || active < 1) return;
    if (Date.now() - touched.current < FOLLOW_AFTER) return;
    intoView(list.current?.children[active]);
  }, [active, follows]);
  const pick = useCallback(
    (at: number) => {
      touched.current = 0;
      onSeek?.(at);
    },
    [onSeek],
  );
  if (!transcript.ready)
    return <Quiet>{transcript.why ?? 'There is no transcript.'}</Quiet>;
  const touch = () => {
    touched.current = Date.now();
  };
  return (
    <ol ref={list} aria-label="Transcript" onWheel={touch} onTouchMove={touch}>
      {lines.map((line, index) => (
        <Line
          key={`${line.start}:${index}`}
          line={line}
          cut={
            version === 'original'
              ? cutAt(cuts, (line.start + line.end) / 2)
              : null
          }
          active={index === active}
          onPick={onSeek === null ? null : pick}
        />
      ))}
    </ol>
  );
}
